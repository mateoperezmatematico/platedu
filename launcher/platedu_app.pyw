import functools
import os
import shutil
import socket
import subprocess
import sys
import threading
import urllib.request
import webbrowser
import tkinter as tk
from tkinter import messagebox

LAUNCHER_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(LAUNCHER_DIR)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

import serve  # noqa: E402


class SilentPlateduHandler(serve.PlateduHandler):
    def log_message(self, format, *args):
        pass


def is_platedu_running(port):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/index.html", timeout=1.0) as resp:
            if resp.status == 200:
                snippet = resp.read(1024).decode("utf-8", errors="ignore")
                return "PlatEdu" in snippet
    except Exception:
        return False
    return False


def open_app_window(url):
    program_files = os.environ.get("ProgramFiles", r"C:\Program Files")
    program_files_x86 = os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")
    local_app_data = os.environ.get("LOCALAPPDATA", "")

    candidates = [
        os.path.join(program_files_x86, "Microsoft", "Edge", "Application", "msedge.exe"),
        os.path.join(program_files, "Microsoft", "Edge", "Application", "msedge.exe"),
        os.path.join(program_files, "Google", "Chrome", "Application", "chrome.exe"),
        os.path.join(program_files_x86, "Google", "Chrome", "Application", "chrome.exe"),
        os.path.join(local_app_data, "Google", "Chrome", "Application", "chrome.exe"),
    ]
    for exe in candidates:
        if exe and os.path.isfile(exe):
            try:
                subprocess.Popen(
                    [exe, f"--app={url}", "--new-window"],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                return
            except OSError:
                continue

    webbrowser.open(url)


def start_server(start_port=4173, max_tries=25):
    handler = functools.partial(SilentPlateduHandler, directory=ROOT_DIR)
    last_error = None
    for port in range(start_port, start_port + max_tries):
        try:
            try:
                httpd = serve.DualStackThreadingHTTPServer(("::", port), handler)
            except OSError:
                httpd = serve.QuietThreadingHTTPServer(("0.0.0.0", port), handler)
            thread = threading.Thread(target=httpd.serve_forever, daemon=True)
            thread.start()
            return httpd, port
        except OSError as exc:
            last_error = exc
    raise RuntimeError(f"No se pudo iniciar el servidor local: {last_error}")


def create_desktop_shortcut():
    ps_script = os.path.join(LAUNCHER_DIR, "crear-acceso-directo.ps1")
    if not os.path.isfile(ps_script):
        return False, "No se encontro launcher/crear-acceso-directo.ps1"
    ps_exe = shutil.which("powershell.exe") or "powershell.exe"
    creation_flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    res = subprocess.run(
        [ps_exe, "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps_script, "-Desktop"],
        cwd=ROOT_DIR,
        capture_output=True,
        text=True,
        creationflags=creation_flags,
    )
    if res.returncode == 0:
        return True, "Acceso directo creado en tu Escritorio con el icono de PlatEdu."
    return False, (res.stderr or res.stdout or "Error creando el acceso directo.").strip()


def run_gui(httpd, port, no_browser=False):
    local_url = f"http://127.0.0.1:{port}/"
    lan_ips = serve.get_lan_ipv4_addresses()
    lan_url = f"http://{lan_ips[0]}:{port}/" if lan_ips else None

    root = tk.Tk()
    root.title("PlatEdu Geo · Atlas de Venezuela")
    root.geometry("452x310")
    root.resizable(False, False)
    root.configure(bg="#f4f8fd")

    ico_path = os.path.join(ROOT_DIR, "src", "assets", "icons", "platedu-icon.ico")
    png_path = os.path.join(ROOT_DIR, "src", "assets", "icons", "platedu-icon.png")

    if os.path.isfile(ico_path):
        try:
            root.iconbitmap(ico_path)
        except tk.TclError:
            pass

    logo_img = None
    if os.path.isfile(png_path):
        try:
            full_img = tk.PhotoImage(file=png_path)
            root.iconphoto(True, full_img)
            logo_img = full_img.subsample(8, 8)
            root._full_icon_ref = full_img
            root._logo_img_ref = logo_img
        except tk.TclError:
            logo_img = None

    header = tk.Frame(root, bg="#0f4c81", height=90)
    header.pack(fill="x")
    header.pack_propagate(False)

    header_inner = tk.Frame(header, bg="#0f4c81")
    header_inner.pack(fill="both", expand=True, padx=18, pady=12)

    if logo_img is not None:
        tk.Label(header_inner, image=logo_img, bg="#0f4c81").pack(side="left", padx=(0, 14))

    title_col = tk.Frame(header_inner, bg="#0f4c81")
    title_col.pack(side="left", fill="y", pady=6)
    tk.Label(
        title_col,
        text="PlatEdu Geo",
        font=("Segoe UI", 17, "bold"),
        fg="#ffffff",
        bg="#0f4c81",
        anchor="w",
    ).pack(anchor="w")
    tk.Label(
        title_col,
        text="Atlas Interactivo de Venezuela · Activo",
        font=("Segoe UI", 9),
        fg="#dbeafe",
        bg="#0f4c81",
        anchor="w",
    ).pack(anchor="w")

    body = tk.Frame(root, bg="#f4f8fd")
    body.pack(fill="both", expand=True, padx=20, pady=16)

    tk.Label(
        body,
        text=f"En este equipo:  {local_url}",
        font=("Segoe UI", 10, "bold"),
        fg="#0f172a",
        bg="#f4f8fd",
        anchor="w",
    ).pack(fill="x")

    lan_text = (
        f"En tu telefono (mismo Wi-Fi):  {lan_url}"
        if lan_url
        else "Modo local listo (funciona incluso sin internet)."
    )
    tk.Label(
        body,
        text=lan_text,
        font=("Segoe UI", 9),
        fg="#475569",
        bg="#f4f8fd",
        anchor="w",
    ).pack(fill="x", pady=(4, 14))

    row1 = tk.Frame(body, bg="#f4f8fd")
    row1.pack(fill="x", pady=(0, 8))

    tk.Button(
        row1,
        text="Abrir PlatEdu Geo",
        font=("Segoe UI", 10, "bold"),
        bg="#0f4c81",
        fg="#ffffff",
        activebackground="#1d4ed8",
        activeforeground="#ffffff",
        relief="flat",
        cursor="hand2",
        pady=8,
        command=lambda: open_app_window(local_url),
    ).pack(side="left", fill="x", expand=True, padx=(0, 6))

    copy_btn_var = tk.StringVar(value="Copiar enlace Wi-Fi" if lan_url else "Copiar enlace local")

    def copy_link():
        target = lan_url or local_url
        root.clipboard_clear()
        root.clipboard_append(target)
        copy_btn_var.set("¡Enlace copiado!")
        root.after(
            2000,
            lambda: copy_btn_var.set("Copiar enlace Wi-Fi" if lan_url else "Copiar enlace local"),
        )

    tk.Button(
        row1,
        textvariable=copy_btn_var,
        font=("Segoe UI", 9, "bold"),
        bg="#ffffff",
        fg="#0f4c81",
        activebackground="#e0f2fe",
        activeforeground="#0f4c81",
        relief="solid",
        bd=1,
        cursor="hand2",
        pady=8,
        command=copy_link,
    ).pack(side="left", fill="x", expand=True, padx=(6, 0))

    shortcut_btn_var = tk.StringVar(value="Crear icono en el Escritorio")

    def make_desktop_icon():
        ok, msg = create_desktop_shortcut()
        if ok:
            shortcut_btn_var.set("¡Icono creado en el Escritorio!")
            messagebox.showinfo("PlatEdu Geo", msg)
        else:
            messagebox.showerror("PlatEdu Geo", msg)

    tk.Button(
        body,
        textvariable=shortcut_btn_var,
        font=("Segoe UI", 9),
        bg="#e0f2fe",
        fg="#075985",
        activebackground="#bae6fd",
        activeforeground="#075985",
        relief="flat",
        cursor="hand2",
        pady=6,
        command=make_desktop_icon,
    ).pack(fill="x", pady=(0, 8))

    def shutdown():
        try:
            httpd.shutdown()
            httpd.server_close()
        except Exception:
            pass
        root.destroy()

    tk.Button(
        body,
        text="Cerrar servidor y salir",
        font=("Segoe UI", 9, "bold"),
        bg="#fee2e2",
        fg="#b91c1c",
        activebackground="#fecaca",
        activeforeground="#991b1b",
        relief="flat",
        cursor="hand2",
        pady=6,
        command=shutdown,
    ).pack(fill="x")

    root.protocol("WM_DELETE_WINDOW", shutdown)

    if not no_browser:
        root.after(200, lambda: open_app_window(local_url))

    root.mainloop()


def main():
    no_browser = "--no-browser" in sys.argv
    port = int(os.environ.get("PLATEDU_PORT", "4173"))

    if is_platedu_running(port):
        if not no_browser:
            open_app_window(f"http://127.0.0.1:{port}/")
        return

    try:
        httpd, active_port = start_server(port)
    except Exception as exc:
        root = tk.Tk()
        root.withdraw()
        messagebox.showerror("PlatEdu Geo", str(exc))
        root.destroy()
        sys.exit(1)

    run_gui(httpd, active_port, no_browser=no_browser)


if __name__ == "__main__":
    main()
