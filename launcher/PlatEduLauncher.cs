using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace PlatEduLauncher
{
    internal static class Program
    {
        private const string MutexName = "Local\\PlatEduGeoVenezuelaLauncher_v1";

        [STAThread]
        private static void Main(string[] args)
        {
            bool noBrowser = false;
            int requestedPort = 4173;

            string envPort = Environment.GetEnvironmentVariable("PLATEDU_PORT");
            int parsedEnv;
            if (!string.IsNullOrEmpty(envPort) && int.TryParse(envPort, out parsedEnv) && parsedEnv > 0 && parsedEnv < 65536)
            {
                requestedPort = parsedEnv;
            }

            for (int i = 0; i < args.Length; i++)
            {
                if (string.Equals(args[i], "--no-browser", StringComparison.OrdinalIgnoreCase))
                {
                    noBrowser = true;
                }
                else if (string.Equals(args[i], "--port", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length)
                {
                    int p;
                    if (int.TryParse(args[i + 1], out p) && p > 0 && p < 65536)
                    {
                        requestedPort = p;
                    }
                }
            }

            bool createdNew;
            using (Mutex mutex = new Mutex(true, MutexName, out createdNew))
            {
                if (!createdNew)
                {
                    if (!noBrowser)
                    {
                        BrowserHelper.OpenApp(string.Format("http://127.0.0.1:{0}/", requestedPort));
                    }
                    return;
                }

                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);

                string serveDir = ResolveServeDirectory();
                if (serveDir == null)
                {
                    MessageBox.Show(
                        "No se encontro index.html junto a PlatEdu.exe.\nColoca PlatEdu.exe en la carpeta raiz del proyecto PlatEdu.",
                        "PlatEdu Geo",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }

                SimpleStaticServer server = new SimpleStaticServer(serveDir);
                int activePort;
                try
                {
                    activePort = server.Start(requestedPort, requestedPort + 25);
                }
                catch (Exception ex)
                {
                    MessageBox.Show(
                        "No se pudo iniciar el servidor local de PlatEdu:\n" + ex.Message,
                        "PlatEdu Geo",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }

                try
                {
                    using (LauncherForm form = new LauncherForm(server, activePort, noBrowser))
                    {
                        Application.Run(form);
                    }
                }
                finally
                {
                    server.Stop();
                }
            }
        }

        private static string ResolveServeDirectory()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            if (File.Exists(Path.Combine(baseDir, "index.html")))
            {
                return Path.GetFullPath(baseDir);
            }

            DirectoryInfo parent = Directory.GetParent(baseDir.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar));
            if (parent != null && File.Exists(Path.Combine(parent.FullName, "index.html")))
            {
                return Path.GetFullPath(parent.FullName);
            }

            return null;
        }
    }

    internal static class BrowserHelper
    {
        public static void OpenApp(string url)
        {
            string[] candidates = new string[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe")
            };

            foreach (string exe in candidates)
            {
                if (!string.IsNullOrEmpty(exe) && File.Exists(exe))
                {
                    try
                    {
                        ProcessStartInfo psi = new ProcessStartInfo();
                        psi.FileName = exe;
                        psi.Arguments = string.Format("--app=\"{0}\" --new-window", url);
                        psi.UseShellExecute = false;
                        Process.Start(psi);
                        return;
                    }
                    catch
                    {
                    }
                }
            }

            try
            {
                ProcessStartInfo fallback = new ProcessStartInfo();
                fallback.FileName = url;
                fallback.UseShellExecute = true;
                Process.Start(fallback);
            }
            catch
            {
            }
        }

        public static string GetLanIpv4()
        {
            try
            {
                using (Socket sock = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp))
                {
                    sock.Connect("8.8.8.8", 80);
                    IPEndPoint ep = sock.LocalEndPoint as IPEndPoint;
                    if (ep != null)
                    {
                        string ip = ep.Address.ToString();
                        if (!ip.StartsWith("127.") && !ip.StartsWith("169.254."))
                        {
                            return ip;
                        }
                    }
                }
            }
            catch
            {
            }

            try
            {
                IPAddress[] addrs = Dns.GetHostAddresses(Dns.GetHostName());
                foreach (IPAddress addr in addrs)
                {
                    if (addr.AddressFamily == AddressFamily.InterNetwork)
                    {
                        string ip = addr.ToString();
                        if (!ip.StartsWith("127.") && !ip.StartsWith("169.254."))
                        {
                            return ip;
                        }
                    }
                }
            }
            catch
            {
            }

            return null;
        }
    }

    internal sealed class SimpleStaticServer
    {
        private static readonly Dictionary<string, string> MimeTypes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            { ".html", "text/html; charset=utf-8" },
            { ".htm", "text/html; charset=utf-8" },
            { ".css", "text/css; charset=utf-8" },
            { ".js", "application/javascript; charset=utf-8" },
            { ".mjs", "application/javascript; charset=utf-8" },
            { ".json", "application/json; charset=utf-8" },
            { ".svg", "image/svg+xml; charset=utf-8" },
            { ".webp", "image/webp" },
            { ".png", "image/png" },
            { ".jpg", "image/jpeg" },
            { ".jpeg", "image/jpeg" },
            { ".ico", "image/x-icon" },
            { ".txt", "text/plain; charset=utf-8" }
        };

        private static readonly HashSet<string> CompressibleExts = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            ".html", ".htm", ".css", ".js", ".mjs", ".json", ".svg", ".txt"
        };

        private static readonly HashSet<string> LongCacheExts = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            ".webp", ".png", ".jpg", ".jpeg", ".ico"
        };

        private readonly string _rootDir;
        private readonly string _rootDirWithSep;
        private readonly object _gzipLock = new object();
        private readonly Dictionary<string, CachedGzip> _gzipCache = new Dictionary<string, CachedGzip>(StringComparer.OrdinalIgnoreCase);
        private TcpListener _listener;
        private Thread _acceptThread;
        private volatile bool _running;

        private sealed class CachedGzip
        {
            public long LastWriteTicks;
            public long RawLength;
            public byte[] Data;
        }

        public SimpleStaticServer(string rootDir)
        {
            _rootDir = Path.GetFullPath(rootDir);
            _rootDirWithSep = _rootDir.EndsWith(Path.DirectorySeparatorChar.ToString())
                ? _rootDir
                : _rootDir + Path.DirectorySeparatorChar;
        }

        public int Start(int startPort, int endPort)
        {
            Exception lastError = null;
            for (int port = startPort; port <= endPort; port++)
            {
                TcpListener candidate = null;
                try
                {
                    try
                    {
                        candidate = new TcpListener(IPAddress.IPv6Any, port);
                        candidate.Server.DualMode = true;
                        candidate.Start();
                    }
                    catch (SocketException)
                    {
                        if (candidate != null)
                        {
                            try { candidate.Stop(); } catch { }
                        }
                        candidate = new TcpListener(IPAddress.Any, port);
                        candidate.Start();
                    }

                    _listener = candidate;
                    _running = true;
                    _acceptThread = new Thread(AcceptLoop);
                    _acceptThread.IsBackground = true;
                    _acceptThread.Start();
                    return port;
                }
                catch (Exception ex)
                {
                    lastError = ex;
                    if (candidate != null)
                    {
                        try { candidate.Stop(); } catch { }
                    }
                }
            }

            throw lastError ?? new InvalidOperationException("No hay puertos disponibles.");
        }

        public void Stop()
        {
            _running = false;
            if (_listener != null)
            {
                try { _listener.Stop(); } catch { }
                _listener = null;
            }
        }

        private void AcceptLoop()
        {
            while (_running)
            {
                TcpClient client = null;
                try
                {
                    client = _listener.AcceptTcpClient();
                    client.NoDelay = true;
                    client.ReceiveTimeout = 5000;
                    client.SendTimeout = 15000;
                    ThreadPool.QueueUserWorkItem(HandleClient, client);
                }
                catch (SocketException)
                {
                    if (!_running) break;
                }
                catch (ObjectDisposedException)
                {
                    break;
                }
                catch
                {
                    if (client != null)
                    {
                        try { client.Close(); } catch { }
                    }
                }
            }
        }

        private void HandleClient(object state)
        {
            TcpClient client = (TcpClient)state;
            try
            {
                using (client)
                using (NetworkStream stream = client.GetStream())
                {
                    string requestText = ReadRequestHeaders(stream);
                    if (string.IsNullOrEmpty(requestText)) return;

                    string[] lines = requestText.Split(new string[] { "\r\n" }, StringSplitOptions.None);
                    if (lines.Length == 0) return;

                    string[] parts = lines[0].Split(' ');
                    if (parts.Length < 2) return;

                    string method = parts[0].ToUpperInvariant();
                    if (method != "GET" && method != "HEAD")
                    {
                        WriteSimpleResponse(stream, 405, "Method Not Allowed", "Method not allowed");
                        return;
                    }

                    bool wantsGzip = false;
                    for (int i = 1; i < lines.Length; i++)
                    {
                        int colon = lines[i].IndexOf(':');
                        if (colon > 0)
                        {
                            string headerName = lines[i].Substring(0, colon).Trim();
                            string headerValue = lines[i].Substring(colon + 1).Trim();
                            if (string.Equals(headerName, "Accept-Encoding", StringComparison.OrdinalIgnoreCase) &&
                                headerValue.IndexOf("gzip", StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                wantsGzip = true;
                            }
                        }
                    }

                    string rawTarget = parts[1];
                    int qIdx = rawTarget.IndexOf('?');
                    string rawPath = qIdx >= 0 ? rawTarget.Substring(0, qIdx) : rawTarget;
                    string decodedPath = Uri.UnescapeDataString(rawPath);
                    if (string.IsNullOrEmpty(decodedPath) || decodedPath == "/")
                    {
                        decodedPath = "/index.html";
                    }

                    string relative = decodedPath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                    string fullPath = Path.GetFullPath(Path.Combine(_rootDir, relative));
                    if (!fullPath.StartsWith(_rootDirWithSep, StringComparison.OrdinalIgnoreCase) &&
                        !string.Equals(fullPath, _rootDir, StringComparison.OrdinalIgnoreCase))
                    {
                        WriteSimpleResponse(stream, 403, "Forbidden", "Forbidden");
                        return;
                    }

                    if (Directory.Exists(fullPath))
                    {
                        fullPath = Path.Combine(fullPath, "index.html");
                    }

                    if (!File.Exists(fullPath))
                    {
                        WriteSimpleResponse(stream, 404, "Not Found", "Not Found");
                        return;
                    }

                    string ext = Path.GetExtension(fullPath);
                    string contentType;
                    if (!MimeTypes.TryGetValue(ext, out contentType))
                    {
                        contentType = "application/octet-stream";
                    }

                    FileInfo info = new FileInfo(fullPath);
                    bool useGzip = wantsGzip && CompressibleExts.Contains(ext) && info.Length >= 512;
                    byte[] payload;

                    if (useGzip)
                    {
                        payload = GetGzipPayload(fullPath, info.LastWriteTimeUtc.Ticks, info.Length);
                    }
                    else
                    {
                        payload = File.ReadAllBytes(fullPath);
                    }

                    string cacheControl = LongCacheExts.Contains(ext) ? "public, max-age=86400" : "no-cache";
                    StringBuilder sb = new StringBuilder();
                    sb.Append("HTTP/1.1 200 OK\r\n");
                    sb.AppendFormat("Content-Type: {0}\r\n", contentType);
                    sb.AppendFormat("Content-Length: {0}\r\n", payload.Length);
                    if (useGzip)
                    {
                        sb.Append("Content-Encoding: gzip\r\n");
                    }
                    sb.AppendFormat("Cache-Control: {0}\r\n", cacheControl);
                    sb.Append("Access-Control-Allow-Origin: *\r\n");
                    sb.Append("Vary: Accept-Encoding\r\n");
                    sb.AppendFormat("Last-Modified: {0}\r\n", info.LastWriteTimeUtc.ToString("R"));
                    sb.Append("Connection: close\r\n\r\n");

                    byte[] headerBytes = Encoding.ASCII.GetBytes(sb.ToString());
                    stream.Write(headerBytes, 0, headerBytes.Length);
                    if (method != "HEAD" && payload.Length > 0)
                    {
                        stream.Write(payload, 0, payload.Length);
                    }
                    stream.Flush();
                }
            }
            catch
            {
            }
        }

        private byte[] GetGzipPayload(string fullPath, long ticks, long rawLength)
        {
            lock (_gzipLock)
            {
                CachedGzip entry;
                if (_gzipCache.TryGetValue(fullPath, out entry) &&
                    entry.LastWriteTicks == ticks &&
                    entry.RawLength == rawLength)
                {
                    return entry.Data;
                }
            }

            byte[] raw = File.ReadAllBytes(fullPath);
            byte[] compressed;
            using (MemoryStream ms = new MemoryStream())
            {
                using (GZipStream gz = new GZipStream(ms, CompressionLevel.Optimal, true))
                {
                    gz.Write(raw, 0, raw.Length);
                }
                compressed = ms.ToArray();
            }

            lock (_gzipLock)
            {
                if (_gzipCache.Count >= 64)
                {
                    _gzipCache.Clear();
                }
                CachedGzip next = new CachedGzip();
                next.LastWriteTicks = ticks;
                next.RawLength = rawLength;
                next.Data = compressed;
                _gzipCache[fullPath] = next;
            }

            return compressed;
        }

        private static string ReadRequestHeaders(NetworkStream stream)
        {
            byte[] buffer = new byte[4096];
            using (MemoryStream ms = new MemoryStream())
            {
                while (ms.Length < 16384)
                {
                    int read = stream.Read(buffer, 0, buffer.Length);
                    if (read <= 0) break;
                    ms.Write(buffer, 0, read);
                    string text = Encoding.ASCII.GetString(ms.GetBuffer(), 0, (int)ms.Length);
                    if (text.IndexOf("\r\n\r\n", StringComparison.Ordinal) >= 0)
                    {
                        return text;
                    }
                }
                return ms.Length > 0 ? Encoding.ASCII.GetString(ms.ToArray()) : null;
            }
        }

        private static void WriteSimpleResponse(NetworkStream stream, int code, string reason, string bodyText)
        {
            byte[] body = Encoding.UTF8.GetBytes(bodyText);
            string header = string.Format(
                "HTTP/1.1 {0} {1}\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: {2}\r\nConnection: close\r\n\r\n",
                code,
                reason,
                body.Length
            );
            byte[] hBytes = Encoding.ASCII.GetBytes(header);
            stream.Write(hBytes, 0, hBytes.Length);
            stream.Write(body, 0, body.Length);
            stream.Flush();
        }
    }

    internal sealed class LauncherForm : Form
    {
        private readonly SimpleStaticServer _server;
        private readonly string _localUrl;
        private readonly string _lanUrl;
        private readonly NotifyIcon _trayIcon;
        private bool _forceExit;

        public LauncherForm(SimpleStaticServer server, int port, bool noBrowser)
        {
            _server = server;
            _localUrl = string.Format("http://127.0.0.1:{0}/", port);
            string lanIp = BrowserHelper.GetLanIpv4();
            _lanUrl = string.IsNullOrEmpty(lanIp) ? null : string.Format("http://{0}:{1}/", lanIp, port);

            Icon appIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);

            Text = "PlatEdu Geo · Atlas de Venezuela";
            ClientSize = new Size(428, 252);
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(244, 248, 253);
            if (appIcon != null)
            {
                Icon = appIcon;
            }

            Panel headerPanel = new Panel();
            headerPanel.Dock = DockStyle.Top;
            headerPanel.Height = 82;
            headerPanel.BackColor = Color.FromArgb(15, 76, 129);
            Controls.Add(headerPanel);

            PictureBox iconBox = new PictureBox();
            iconBox.Size = new Size(54, 54);
            iconBox.Location = new Point(18, 14);
            iconBox.SizeMode = PictureBoxSizeMode.Zoom;
            if (appIcon != null)
            {
                iconBox.Image = appIcon.ToBitmap();
            }
            headerPanel.Controls.Add(iconBox);

            Label titleLbl = new Label();
            titleLbl.Text = "PlatEdu Geo";
            titleLbl.Font = new Font("Segoe UI", 16f, FontStyle.Bold);
            titleLbl.ForeColor = Color.White;
            titleLbl.AutoSize = true;
            titleLbl.Location = new Point(84, 15);
            headerPanel.Controls.Add(titleLbl);

            Label subLbl = new Label();
            subLbl.Text = "Atlas Interactivo de Venezuela · Activo";
            subLbl.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            subLbl.ForeColor = Color.FromArgb(219, 234, 254);
            subLbl.AutoSize = true;
            subLbl.Location = new Point(86, 46);
            headerPanel.Controls.Add(subLbl);

            Label localLbl = new Label();
            localLbl.Text = "En este equipo:  " + _localUrl;
            localLbl.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            localLbl.ForeColor = Color.FromArgb(15, 23, 42);
            localLbl.AutoSize = true;
            localLbl.Location = new Point(20, 100);
            Controls.Add(localLbl);

            Label lanLbl = new Label();
            lanLbl.Text = _lanUrl != null
                ? "En tu telefono (mismo Wi-Fi):  " + _lanUrl
                : "Sin conexion Wi-Fi local detectada (funciona local sin internet).";
            lanLbl.Font = new Font("Segoe UI", 9f, FontStyle.Regular);
            lanLbl.ForeColor = Color.FromArgb(71, 85, 105);
            lanLbl.AutoSize = true;
            lanLbl.Location = new Point(20, 126);
            Controls.Add(lanLbl);

            Button openBtn = new Button();
            openBtn.Text = "Abrir PlatEdu Geo";
            openBtn.Font = new Font("Segoe UI", 10f, FontStyle.Bold);
            openBtn.BackColor = Color.FromArgb(15, 76, 129);
            openBtn.ForeColor = Color.White;
            openBtn.FlatStyle = FlatStyle.Flat;
            openBtn.FlatAppearance.BorderSize = 0;
            openBtn.Size = new Size(188, 38);
            openBtn.Location = new Point(20, 162);
            openBtn.Cursor = Cursors.Hand;
            openBtn.Click += delegate { BrowserHelper.OpenApp(_localUrl); };
            Controls.Add(openBtn);

            Button copyBtn = new Button();
            copyBtn.Text = _lanUrl != null ? "Copiar enlace Wi-Fi" : "Copiar enlace local";
            copyBtn.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            copyBtn.BackColor = Color.White;
            copyBtn.ForeColor = Color.FromArgb(15, 76, 129);
            copyBtn.FlatStyle = FlatStyle.Flat;
            copyBtn.FlatAppearance.BorderColor = Color.FromArgb(191, 219, 254);
            copyBtn.Size = new Size(188, 38);
            copyBtn.Location = new Point(220, 162);
            copyBtn.Cursor = Cursors.Hand;
            copyBtn.Click += delegate
            {
                string target = _lanUrl ?? _localUrl;
                Clipboard.SetText(target);
                copyBtn.Text = "Enlace copiado!";
            };
            Controls.Add(copyBtn);

            Button exitBtn = new Button();
            exitBtn.Text = "Cerrar servidor y salir";
            exitBtn.Font = new Font("Segoe UI", 9f, FontStyle.Regular);
            exitBtn.BackColor = Color.FromArgb(254, 226, 226);
            exitBtn.ForeColor = Color.FromArgb(185, 28, 28);
            exitBtn.FlatStyle = FlatStyle.Flat;
            exitBtn.FlatAppearance.BorderColor = Color.FromArgb(252, 165, 165);
            exitBtn.Size = new Size(388, 32);
            exitBtn.Location = new Point(20, 208);
            exitBtn.Cursor = Cursors.Hand;
            exitBtn.Click += delegate { ExitApp(); };
            Controls.Add(exitBtn);

            ContextMenuStrip trayMenu = new ContextMenuStrip();
            trayMenu.Items.Add("Abrir PlatEdu Geo", null, delegate { BrowserHelper.OpenApp(_localUrl); });
            trayMenu.Items.Add("Mostrar panel", null, delegate { RestoreFromTray(); });
            trayMenu.Items.Add(new ToolStripSeparator());
            trayMenu.Items.Add("Cerrar PlatEdu", null, delegate { ExitApp(); });

            _trayIcon = new NotifyIcon();
            _trayIcon.Text = "PlatEdu Geo · Atlas de Venezuela";
            _trayIcon.Icon = appIcon ?? SystemIcons.Application;
            _trayIcon.ContextMenuStrip = trayMenu;
            _trayIcon.Visible = true;
            _trayIcon.DoubleClick += delegate { RestoreFromTray(); };

            if (noBrowser)
            {
                WindowState = FormWindowState.Minimized;
                ShowInTaskbar = false;
            }
            else
            {
                Shown += delegate
                {
                    BrowserHelper.OpenApp(_localUrl);
                };
            }
        }

        private void RestoreFromTray()
        {
            Show();
            WindowState = FormWindowState.Normal;
            ShowInTaskbar = true;
            Activate();
        }

        private void ExitApp()
        {
            _forceExit = true;
            _trayIcon.Visible = false;
            _trayIcon.Dispose();
            _server.Stop();
            Close();
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!_forceExit && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Hide();
                ShowInTaskbar = false;
                _trayIcon.ShowBalloonTip(
                    2200,
                    "PlatEdu Geo sigue activo",
                    "Haz doble clic en el icono de la bandeja para abrir o cerrar.",
                    ToolTipIcon.Info
                );
                return;
            }
            base.OnFormClosing(e);
        }
    }
}
