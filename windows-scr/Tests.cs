using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
namespace DashboardScreensaver {
internal static class Tests {
    static int passed;
    static void Check(bool value, string name) { if (!value) throw new Exception(name); passed++; Console.WriteLine("PASS " + name); }
    [STAThread] public static int Main() {
        AppDomain.CurrentDomain.AssemblyResolve += Bootstrap.Resolve;
        try { Native.ConfigureDpi(IntPtr.Zero); return Run(); } catch (Exception e) { Console.Error.WriteLine(e); return 1; }
    }
    [MethodImpl(MethodImplOptions.NoInlining)] static int Run() {
        string output = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "../test-results")); Directory.CreateDirectory(output);
        Check(LaunchOptions.Parse(new string[0]).Mode == 'c', "default config");
        Check(LaunchOptions.Parse(new[] { "/S" }).Mode == 's', "fullscreen argument");
        Check(LaunchOptions.Parse(new[] { "/p", "12345" }).Parent.ToInt64() == 12345, "preview space handle");
        Check(LaunchOptions.Parse(new[] { "/p:12345" }).Parent.ToInt64() == 12345, "preview colon handle");
        Check(LaunchOptions.Parse(new[] { "/c:12345" }).Mode == 'c', "config colon handle");
        foreach (string bad in new[] { "/p", "/p:0", "/p:abc", "/s:1", "/garbage" }) { bool rejected = false; try { LaunchOptions.Parse(new[] { bad }); } catch (ArgumentException) { rejected = true; } Check(rejected, "reject " + bad); }
        Settings settings = new Settings { Url = "http://localhost:3000/screensaver?foo=bar&theme=old&exitOnInput=1", Theme = "eink-color", NightDim = false };
        Uri url = settings.BuildUrl(); var q = System.Web.HttpUtility.ParseQueryString(url.Query);
        Check(q["foo"] == "bar" && q["theme"] == "eink-color" && q["nightDim"] == "0" && q["exitOnInput"] == "0", "query options preserve unrelated fields");
        Check(Settings.Fallback(url).AbsolutePath == "/screensaver.html" && Settings.Fallback(url).Query == url.Query, "404 fallback preserves query");
        Check(Settings.Fallback(new Uri("http://localhost/custom")) == null, "no unrelated fallback");
        Check(!InputGuard.Moved(6, 8, 0, 0) && InputGuard.Moved(11, 0, 0, 0), "mouse threshold strictly over 10 px");
        Check(!InputGuard.Moved(-6, -8, 0, 0) && InputGuard.Moved(-11, 0, 0, 0), "mouse threshold negative coordinates");
        foreach (int message in new[] {0x0201,0x0204,0x0207,0x020B,0x020A,0x020E}) Check(InputGuard.ExitMouse(message,0,0,0,0), "exit on mouse message " + message);
        Check(InputGuard.ExitKey(0x0100) && InputGuard.ExitKey(0x0104) && !InputGuard.ExitKey(0x0101), "key and system key press exit");
        Check(!InputGuard.ExitMouse(0x0200,6,8,0,0) && InputGuard.ExitMouse(0x0200,11,0,0,0), "mouse move threshold");
        bool invalid = false; try { new Settings { Url = "file:///C:/Windows" }.Validate(); } catch { invalid = true; } Check(invalid, "reject non HTTP URL");
        string configFixture = Path.Combine(output,"settings-fixture.json");
        settings.SaveTo(configFixture); Settings saved = Settings.LoadFrom(configFixture);
        Check(saved.Url == settings.Url && saved.Theme == settings.Theme && saved.NightDim == settings.NightDim, "configuration file roundtrip");
        settings.Theme = "eink-mono-light"; settings.NightDim = true; settings.SaveTo(configFixture); saved = Settings.LoadFrom(configFixture);
        Check(saved.Theme == "eink-mono-light" && saved.NightDim, "atomic config replace");
        File.WriteAllText(configFixture,"invalid json"); Check(Settings.LoadFrom(configFixture).Theme == "eink-mono-dark", "corrupt config safe defaults");
        File.Delete(configFixture);
        Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); Bootstrap.ConfigureLoader();
        using (Fixture fixture = new Fixture()) {
            using (Form host = new Form { Text = "Screensaver fixture preview host", Size = new Size(700, 440), StartPosition = FormStartPosition.Manual, Location = new Point(24, 24) }) {
                host.Show();
                Settings sample = new Settings { Url = fixture.Base + "/screensaver", Theme = "eink-color", NightDim = false };
                using (SaverForm preview = new SaverForm(sample, host.Handle)) {
                    preview.Show(); Wait(() => preview.Ready, 25000, "preview WebView2 ready");
                    Check(preview.UsedFallback && preview.LastHttpStatus == 200, "real WebView2 404 fallback");
                    Check(GetParent(preview.Handle) == host.Handle, "preview is native child");
                    Check(preview.ClientSize == host.ClientSize, "preview fits parent");
                    host.ClientSize = new Size(560, 315); Pump(500); Check(preview.Size == host.ClientSize, "preview resizes with parent");
                    Task<string> read = preview.Browser.CoreWebView2.ExecuteScriptAsync("JSON.stringify({theme:new URL(location).searchParams.get('theme'),nightDim:new URL(location).searchParams.get('nightDim'),w:innerWidth,h:innerHeight})");
                    Wait(() => read.IsCompleted, 5000, "query read"); Check(read.Result.Contains("eink-color") && read.Result.Contains("nightDim"), "options reach embedded page");
                    using (FileStream png = File.Create(Path.Combine(output, "preview-fixture.png"))) { Task shot = preview.Browser.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, png); Wait(() => shot.IsCompleted, 5000, "fixture capture"); shot.GetAwaiter().GetResult(); }
                    Pump(250); Check(!preview.IsDisposed, "preview stays open");
                    host.Close(); Wait(() => preview.IsDisposed, 5000, "preview exits with parent");
                }
            }
            using (Form host = new Form { Size = new Size(400, 260) }) {
                host.Show(); fixture.Status = 503;
                using (SaverForm preview = new SaverForm(new Settings { Url = fixture.Base + "/screensaver" }, host.Handle)) { preview.Show(); Wait(() => preview.LastHttpStatus == 503, 15000, "503 observed"); Check(!preview.UsedFallback && !preview.Ready, "503 does not trigger 404 fallback"); preview.Close(); }
                host.Close();
            }
        }
        string scr = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "DashboardScreensaver.scr");
        using (Form host = new Form { Size = new Size(440, 280), ShowInTaskbar = false }) {
            host.Show();
            using (Process process = Process.Start(new ProcessStartInfo(scr, "/p " + host.Handle.ToInt64()) { UseShellExecute = false, WorkingDirectory = Path.GetTempPath() })) {
                IntPtr child = IntPtr.Zero;
                try {
                    Wait(() => { child = FindWindowEx(host.Handle, IntPtr.Zero, null, "Dashboard Screensaver"); return child != IntPtr.Zero || process.HasExited; }, 15000, "compiled scr preview launch");
                    Check(!process.HasExited && GetParent(child) == host.Handle, "actual single-file scr embeds in HWND");
                    Wait(() => HasReady(process.Id), 25000, "actual scr preview page ready");
                    Check(!process.HasExited, "actual scr preview loaded configured dashboard");
                    host.ClientSize = new Size(480, 290); Pump(500); Native.Rect r; Native.GetClientRect(child, out r);
                    Check(r.Right == 480 && r.Bottom == 290, "actual single-file scr native resize");
                } finally { if (child != IntPtr.Zero) Native.PostMessage(child, 0x0010, IntPtr.Zero, IntPtr.Zero); }
                Wait(() => process.HasExited, 8000, "compiled scr preview close"); Check(process.ExitCode == 0, "actual scr preview clean exit");
                CleanupProcessTempFolders(process.Id);
            }
            host.Close();
        }
        using (Process process = Process.Start(new ProcessStartInfo(scr, "/c") { UseShellExecute = false, WorkingDirectory = Path.GetTempPath() })) {
            IntPtr window = IntPtr.Zero;
            try {
                Wait(() => { process.Refresh(); if (process.HasExited) return true; window = ProcessWindow(process.Id); return window != IntPtr.Zero; }, 10000, "compiled scr config launch");
                Check(!process.HasExited && window != IntPtr.Zero, "actual scr configuration dialog");
            } finally { if (window != IntPtr.Zero) Native.PostMessage(window, 0x0010, IntPtr.Zero, IntPtr.Zero); }
            Wait(() => process.HasExited, 5000, "config cancel close"); Check(process.ExitCode == 0, "config cancel clean exit");
        }
        foreach (bool shell in new[] { false, true })
        using (Process process = Process.Start(new ProcessStartInfo(scr, shell ? "" : "/s") { UseShellExecute = shell, WorkingDirectory = Path.GetTempPath() })) {
            IntPtr window = IntPtr.Zero;
            try {
                Wait(() => { process.Refresh(); if (process.HasExited) return true; window = ProcessWindow(process.Id); return window != IntPtr.Zero; }, 10000, "actual scr fullscreen launch");
                if (process.HasExited) throw new Exception("Fullscreen exited early, code " + process.ExitCode); Check(window != IntPtr.Zero, "actual scr fullscreen window");
                Pump(500); Native.Rect bounds; GetWindowRect(window, out bounds);
                Rectangle expected = Screen.PrimaryScreen.Bounds;
                Check(bounds.Left == expected.Left && bounds.Top == expected.Top && bounds.Right == expected.Right && bounds.Bottom == expected.Bottom, "fullscreen primary monitor bounds");
                Check((Native.GetWindowLongPtr(window, -20).ToInt64() & 8) != 0, "fullscreen topmost");
                Check((Native.GetWindowLongPtr(window, -16).ToInt64() & 0x00C00000) == 0, "fullscreen borderless");
                Wait(() => HasReady(process.Id), 25000, "actual scr fullscreen page ready");
                Check(!process.HasExited, shell ? "Windows shell default open loaded dashboard" : "actual scr fullscreen loaded configured dashboard");
            } finally { if (window != IntPtr.Zero) Native.PostMessage(window, 0x0010, IntPtr.Zero, IntPtr.Zero); }
            Wait(() => process.HasExited, 8000, "fullscreen close"); Check(process.ExitCode == 0, "fullscreen native hooks initialize and clean exit");
            CleanupProcessTempFolders(process.Id);
        }
        Console.WriteLine("TOTAL PASS: " + passed); File.WriteAllText(Path.Combine(output, "verification.txt"), "Passed: " + passed + "\r\nWebView2 fixture, native preview parent/resize, 404 fallback and 503 handling; actual single-file /p, /c, /s; native hooks initialized, input message classification tested without synthetic keyboard/mouse input.\r\nNo service restarts or dashboard writes.\r\n"); return 0;
    }
    static bool HasReady(int pid) {
        try {
            using (FileStream stream = new FileStream(Bootstrap.StatusPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (StreamReader reader = new StreamReader(stream, Encoding.UTF8)) {
                return reader.ReadToEnd().Contains("PID=" + pid + " ready");
            }
        } catch (IOException) { return false; }
    }
    static void CleanupProcessTempFolders(int pid) {
        try {
            if (!Directory.Exists(Bootstrap.LocalRoot)) return;
            string pattern = "WebView2-*-tmp-" + pid + "-*";
            for (int attempt = 0; attempt < 20; attempt++) {
                string[] dirs = Directory.GetDirectories(Bootstrap.LocalRoot, pattern);
                if (dirs.Length == 0) return;
                foreach (string dir in dirs) Bootstrap.CleanupTempUserDataFolder(dir);
                if (Directory.GetDirectories(Bootstrap.LocalRoot, pattern).Length == 0) return;
                Thread.Sleep(150);
            }
        } catch {}
    }
    static void Wait(Func<bool> condition, int timeout, string description) { Stopwatch watch = Stopwatch.StartNew(); while (!condition()) { if (watch.ElapsedMilliseconds > timeout) throw new Exception("Timeout: " + description); Application.DoEvents(); Thread.Sleep(20); } }
    static void Pump(int ms) { Stopwatch watch = Stopwatch.StartNew(); while (watch.ElapsedMilliseconds < ms) { Application.DoEvents(); Thread.Sleep(10); } }
    delegate bool EnumProc(IntPtr h, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr data);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder text, int count);
    static IntPtr ProcessWindow(int pid) { IntPtr result = IntPtr.Zero; EnumWindows(delegate(IntPtr h, IntPtr data) { uint owner; GetWindowThreadProcessId(h, out owner); if (owner == pid) { StringBuilder title = new StringBuilder(200); GetWindowText(h,title,200); if (title.ToString() == "Dashboard Screensaver settings" || title.ToString() == "Dashboard Screensaver" || title.ToString() == "Cấu hình Dashboard Screensaver") { result = h; return false; } } return true; }, IntPtr.Zero); return result; }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string title);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out Native.Rect rect);
    [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr h);
    internal sealed class Fixture : IDisposable {
        readonly TcpListener listener; readonly Thread thread; volatile bool running = true; public volatile int Status = 404; public string Base;
        public Fixture() { listener = new TcpListener(IPAddress.Loopback, 0); listener.Start(); Base = "http://127.0.0.1:" + ((IPEndPoint)listener.LocalEndpoint).Port; thread = new Thread(Serve) { IsBackground = true }; thread.Start(); }
        void Serve() { while (running) { try { TcpClient client = listener.AcceptTcpClient(); ThreadPool.QueueUserWorkItem(delegate { using (client) { try { client.ReceiveTimeout = 2000; using (NetworkStream stream = client.GetStream()) { StreamReader reader = new StreamReader(stream, Encoding.ASCII, false, 1024, true); string line = reader.ReadLine(); if (line == null) return; while (!String.IsNullOrEmpty(reader.ReadLine())) {} bool main = line.Contains(" /screensaver?"); int status = main ? Status : 200; string body = status == 200 ? "<!doctype html><html><meta charset='utf-8'><style>body{margin:0;background:#000;color:#fff;font:28px Segoe UI;display:grid;place-items:center;height:100vh}small{font-size:14px;color:#4ade80}</style><body><div>Dashboard Screensaver<br><small>WebView2 · fixture 404 → HTML · 16:9</small></div></body></html>" : "Fixture HTTP " + status; byte[] bytes = Encoding.UTF8.GetBytes(body); byte[] header = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + " Test\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: " + bytes.Length + "\r\nConnection: close\r\n\r\n"); stream.Write(header,0,header.Length); stream.Write(bytes,0,bytes.Length); } } catch {} } }); } catch { if (running) throw; } } }
        public void Dispose() { running = false; listener.Stop(); thread.Join(1000); }
    }
}
}
