using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Web;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: System.Reflection.AssemblyVersion("1.2.1.0")]
namespace DashboardScreensaver {

internal static class UiLanguage {
    internal static string T(string en, string vi) {
        try {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            foreach (string path in new string[] { Path.Combine(baseDir,"dashboard","config.json"), Path.GetFullPath(Path.Combine(baseDir,"..","dashboard","config.json")), Path.GetFullPath(Path.Combine(baseDir,"..","..","dashboard","config.json")) }) {
                if (File.Exists(path)) return System.Text.RegularExpressions.Regex.IsMatch(File.ReadAllText(path), @"""language""\s*:\s*""vi""") ? vi : en;
            }
        } catch {}
        return en;
    }
}

internal static class Bootstrap {
    internal static string StatusPath { get { return Path.Combine(LocalRoot, "last-run.log"); } }
    internal static void Trace(string stage, Exception error = null) {
        try {
            Directory.CreateDirectory(LocalRoot);
            string line = DateTime.UtcNow.ToString("o") + " PID=" + System.Diagnostics.Process.GetCurrentProcess().Id + " " + stage;
            if (error != null) line += " " + error.GetType().FullName + " HRESULT=0x" + error.HResult.ToString("X8");
            byte[] payload = new System.Text.UTF8Encoding(false).GetBytes(line + Environment.NewLine);
            bool allowRotate = stage != null && stage.StartsWith("start ", StringComparison.Ordinal);
            for (int attempt = 0; attempt < 5; attempt++) {
                try {
                    if (allowRotate && File.Exists(StatusPath) && new FileInfo(StatusPath).Length > 65536) {
                        using (FileStream reset = new FileStream(StatusPath, FileMode.Create, FileAccess.Write, FileShare.ReadWrite | FileShare.Delete)) {
                            reset.Write(payload, 0, payload.Length);
                        }
                    } else {
                        using (FileStream stream = new FileStream(StatusPath, FileMode.Append, FileAccess.Write, FileShare.ReadWrite | FileShare.Delete)) {
                            stream.Write(payload, 0, payload.Length);
                        }
                    }
                    return;
                } catch (IOException) {
                    if (attempt == 4) return;
                    System.Threading.Thread.Sleep(15);
                }
            }
        } catch {}
    }
    internal static void CleanupTempUserDataFolder(string path) {
        if (String.IsNullOrEmpty(path)) return;
        try { if (Directory.Exists(path)) Directory.Delete(path, true); } catch {}
    }
    internal static void CleanupStaleTempFolders() {
        try {
            if (!Directory.Exists(LocalRoot)) return;
            foreach (string dir in Directory.GetDirectories(LocalRoot, "WebView2-*-tmp-*")) {
                string name = Path.GetFileName(dir);
                int marker = name.IndexOf("-tmp-", StringComparison.Ordinal);
                if (marker < 0) continue;
                string rest = name.Substring(marker + 5);
                int dash = rest.IndexOf('-');
                int pid;
                if (dash > 0 && int.TryParse(rest.Substring(0, dash), out pid)) {
                    bool alive = false;
                    try { using (System.Diagnostics.Process p = System.Diagnostics.Process.GetProcessById(pid)) { alive = !p.HasExited; } } catch {}
                    if (alive) continue;
                }
                CleanupTempUserDataFolder(dir);
            }
        } catch {}
    }
    [STAThread] public static int Main(string[] args) {
        AppDomain.CurrentDomain.AssemblyResolve += Resolve;
        try { int result = Run(args); Trace("exit code=" + result); return result; }
        catch (Exception error) { try { Directory.CreateDirectory(LocalRoot); File.WriteAllText(Path.Combine(LocalRoot,"last-error.log"), error.GetType().FullName + "\r\n" + error.StackTrace); } catch {} if (args.Length == 0 || args[0].StartsWith("/c", StringComparison.OrdinalIgnoreCase)) MessageBox.Show(UiLanguage.T("Unable to open Screensaver. Rebuild or check WebView2 Runtime. Dashboard service settings are unchanged.","Không mở được Screensaver. Hãy build lại hoặc kiểm tra WebView2 Runtime. Không thay đổi dịch vụ dashboard."), "Dashboard Screensaver", MessageBoxButtons.OK, MessageBoxIcon.Error); return 1; }
    }
    internal static Assembly Resolve(object sender, ResolveEventArgs e) {
        string name = new AssemblyName(e.Name).Name;
        if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms") return null;
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name + ".dll")) {
            if (s == null) return null;
            using (MemoryStream m = new MemoryStream()) { s.CopyTo(m); return Assembly.Load(m.ToArray()); }
        }
    }
    [MethodImpl(MethodImplOptions.NoInlining)] internal static int Run(string[] args) {
        LaunchOptions options;
        try { options = LaunchOptions.Parse(args); } catch (ArgumentException) { return 2; }
        Trace("start /" + options.Mode);
        if (options.Mode == 'p' && !Native.IsWindow(options.Parent)) return 2;
        Native.ConfigureDpi(options.Parent);
        Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
        if (options.Mode == 'c') { using (ConfigForm form = new ConfigForm()) Application.Run(form); return 0; }
        ConfigureLoader();
        if (options.Mode == 'p') { using (SaverForm form = new SaverForm(Settings.Load(), options.Parent)) Application.Run(form); }
        else { using (SaverContext context = new SaverContext(Settings.Load())) Application.Run(context); }
        return 0;
    }
    internal static string LocalRoot { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DashboardScreensaver"); } }
    [MethodImpl(MethodImplOptions.NoInlining)] internal static void ConfigureLoader() {
        byte[] bytes;
        using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("WebView2Loader.dll"))
        using (MemoryStream memory = new MemoryStream()) { if (stream == null) throw new IOException("Loader missing"); stream.CopyTo(memory); bytes = memory.ToArray(); }
        string hash; using (SHA256 sha = SHA256.Create()) hash = BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "");
        string folder = Path.Combine(LocalRoot, "native", hash); Directory.CreateDirectory(folder);
        string target = Path.Combine(folder, "WebView2Loader.dll");
        if (!File.Exists(target)) {
            string temp = target + "." + Guid.NewGuid().ToString("N") + ".tmp";
            File.WriteAllBytes(temp, bytes);
            try { File.Move(temp, target); } catch (IOException) { if (!File.Exists(target)) throw; } finally { if (File.Exists(temp)) File.Delete(temp); }
        }
        using (SHA256 sha = SHA256.Create()) {
            if (BitConverter.ToString(sha.ComputeHash(File.ReadAllBytes(target))).Replace("-", "") != hash) throw new IOException("Loader checksum mismatch");
        }
        CoreWebView2Environment.SetLoaderDllFolderPath(folder);
    }
}
internal sealed class LaunchOptions {
    public char Mode; public IntPtr Parent;
    public static LaunchOptions Parse(string[] args) {
        if (args.Length == 0) return new LaunchOptions { Mode = 'c' };
        string first = args[0].Trim().ToLowerInvariant();
        if (first.Length < 2 || (first[0] != '/' && first[0] != '-')) throw new ArgumentException();
        char mode = first[1]; if (mode != 's' && mode != 'p' && mode != 'c') throw new ArgumentException();
        string value = first.Length > 2 && first[2] == ':' ? first.Substring(3) : "";
        if (first.Length > 2 && first[2] != ':') throw new ArgumentException();
        if (args.Length > 2 || (value.Length > 0 && args.Length > 1)) throw new ArgumentException();
        if (args.Length == 2) value = args[1];
        long handle = 0;
        if (value.Length > 0 && (!long.TryParse(value, out handle) || handle < 0)) throw new ArgumentException();
        if (mode == 'p' && handle == 0) throw new ArgumentException();
        if (mode == 's' && value.Length > 0) throw new ArgumentException();
        return new LaunchOptions { Mode = mode, Parent = new IntPtr(handle) };
    }
}
internal sealed class Settings {
    public string Url { get; set; }
    public string Theme { get; set; }
    public bool NightDim { get; set; }
    public Settings() { Url = "http://localhost:3001/"; Theme = "eink-mono-dark"; NightDim = true; }
    public static readonly string[] Themes = { "eink-mono-dark", "eink-mono-light", "eink-color" };
    public static string ConfigPath { get { return Path.Combine(Bootstrap.LocalRoot, "settings.json"); } }
    public static Settings Load() { return LoadFrom(ConfigPath); }
    internal static Settings LoadFrom(string path) { try { Settings s = new JavaScriptSerializer().Deserialize<Settings>(File.ReadAllText(path)); s.Validate(); return s; } catch { return new Settings(); } }
    public void Validate() {
        Uri uri; if (String.IsNullOrWhiteSpace(Url) || Url.Length > 2048 || !Uri.TryCreate(Url, UriKind.Absolute, out uri) || (uri.Scheme != "http" && uri.Scheme != "https") || !String.IsNullOrEmpty(uri.UserInfo)) throw new ArgumentException(UiLanguage.T("URL must use HTTP/HTTPS without a username or password.","URL phải là HTTP/HTTPS và không chứa tài khoản hoặc mật khẩu."));
        if (Array.IndexOf(Themes, Theme) < 0) throw new ArgumentException(UiLanguage.T("Invalid theme.","Theme không hợp lệ."));
    }
    public void Save() { SaveTo(ConfigPath); }
    internal void SaveTo(string path) {
        Validate(); Directory.CreateDirectory(Path.GetDirectoryName(path)); string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        File.WriteAllText(temp, new JavaScriptSerializer().Serialize(this), new System.Text.UTF8Encoding(false));
        try { if (File.Exists(path)) File.Replace(temp, path, null); else File.Move(temp, path); }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }
    public Uri BuildUrl() {
        Validate(); UriBuilder builder = new UriBuilder(Url); var query = HttpUtility.ParseQueryString(builder.Query);
        query["theme"] = Theme; query["nightDim"] = NightDim ? "1" : "0"; query["exitOnInput"] = "0"; builder.Query = query.ToString(); return builder.Uri;
    }
    public static Uri Fallback(Uri uri) {
        if (uri.AbsolutePath.TrimEnd('/').Equals("/screensaver", StringComparison.OrdinalIgnoreCase)) { UriBuilder b = new UriBuilder(uri); b.Path = "/screensaver.html"; return b.Uri; }
        return null;
    }
}
internal sealed class ConfigForm : Form {
    readonly TextBox url = new TextBox(); readonly ComboBox theme = new ComboBox(); readonly CheckBox night = new CheckBox();
    public ConfigForm() {
        Text = UiLanguage.T("Dashboard Screensaver settings","Cấu hình Dashboard Screensaver"); ClientSize = new Size(540, 245); FormBorderStyle = FormBorderStyle.FixedDialog;
        StartPosition = FormStartPosition.CenterScreen; MaximizeBox = false; MinimizeBox = false; AutoScaleMode = AutoScaleMode.Dpi;
        Settings s = Settings.Load();
        Label label = new Label { Text = UiLanguage.T("Dashboard URL (fallback on /screensaver HTTP 404)","URL dashboard (tự fallback khi /screensaver trả 404)"), AutoSize = true, Location = new Point(18, 18) }; Controls.Add(label);
        url.SetBounds(18, 43, 500, 25); url.Text = s.Url; Controls.Add(url);
        Controls.Add(new Label { Text = UiLanguage.T("Theme","Giao diện"), AutoSize = true, Location = new Point(18, 82) });
        theme.SetBounds(135, 78, 260, 28); theme.DropDownStyle = ComboBoxStyle.DropDownList; theme.Items.AddRange(Settings.Themes); theme.SelectedItem = s.Theme; Controls.Add(theme);
        night.SetBounds(18, 118, 500, 25); night.Text = UiLanguage.T("Night dimming (nightDim)","Dịu sáng ban đêm (nightDim)"); night.Checked = s.NightDim; Controls.Add(night);
        Controls.Add(new Label { Text = UiLanguage.T("Saved on this PC; dashboard settings are unchanged.","Chỉ lưu trên PC; không thay đổi cấu hình dashboard hoặc iPhone."), AutoSize = true, Location = new Point(18, 156) });
        Button save = new Button { Text = UiLanguage.T("Save","Lưu"), Location = new Point(345, 197), Size = new Size(80, 30) }; save.Click += delegate { try { new Settings { Url = url.Text.Trim(), Theme = (string)theme.SelectedItem, NightDim = night.Checked }.Save(); DialogResult = DialogResult.OK; Close(); } catch (Exception) { MessageBox.Show(this, UiLanguage.T("Unable to save. Check HTTP/HTTPS URL, theme and LocalAppData write permissions.","Không lưu được. Kiểm tra URL HTTP/HTTPS, theme và quyền ghi thư mục LocalAppData."), Text); } }; Controls.Add(save); AcceptButton = save;
        Button cancel = new Button { Text = UiLanguage.T("Cancel","Hủy"), Location = new Point(435, 197), Size = new Size(80, 30), DialogResult = DialogResult.Cancel }; Controls.Add(cancel); CancelButton = cancel;
    }
}
internal class SaverForm : Form {
    readonly IntPtr previewParent; readonly Settings settings; readonly Label message; readonly Timer timer = new Timer();
    internal WebView2 Browser; internal bool Ready; internal int LastHttpStatus; internal bool UsedFallback;
    Uri primary; bool initializing, failed, recreateBrowser; DateTime retryAfter; Size previousSize; string tempUserDataFolder;
    public SaverForm(Settings value, IntPtr parent) {
        settings = value; previewParent = parent;
        Text = "Dashboard Screensaver"; BackColor = Color.Black; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual; AutoScaleMode = AutoScaleMode.None;
        if (parent != IntPtr.Zero) { Native.Rect rect; Native.GetClientRect(parent, out rect); Bounds = new Rectangle(0, 0, Math.Max(1, rect.Right), Math.Max(1, rect.Bottom)); }
        else { TopMost = true; Bounds = Screen.PrimaryScreen.Bounds; }
        message = new Label { Dock = DockStyle.Fill, ForeColor = Color.Silver, BackColor = Color.Black, TextAlign = ContentAlignment.MiddleCenter, Text = UiLanguage.T("Opening dashboard…","Đang mở dashboard…") }; Controls.Add(message);
        timer.Interval = 250; timer.Tick += delegate { MonitorParentAndRetry(); }; timer.Start();
        Shown += delegate {
            if (previewParent != IntPtr.Zero) {
                long style = Native.GetWindowLongPtr(Handle, -16).ToInt64();
                Native.SetWindowLongPtr(Handle, -16, new IntPtr((style | 0x40000000L) & ~0x80000000L));
                Native.SetParent(Handle, previewParent);
                if (Native.GetParent(Handle) != previewParent) { Close(); return; }
                Native.Rect r; Native.GetClientRect(previewParent, out r);
                Native.SetWindowPos(Handle, IntPtr.Zero, 0, 0, Math.Max(1,r.Right), Math.Max(1,r.Bottom), 0x0034);
            }
        };
        Shown += async delegate { if (!IsDisposed) await InitializeBrowser(); };
        FormClosed += delegate { timer.Stop(); timer.Dispose(); if (Browser != null) Browser.Dispose(); Bootstrap.CleanupTempUserDataFolder(tempUserDataFolder); tempUserDataFolder = null; };
    }
    protected override bool ShowWithoutActivation { get { return previewParent != IntPtr.Zero; } }
    protected override CreateParams CreateParams {
        get { CreateParams p = base.CreateParams; if (previewParent != IntPtr.Zero) { p.Parent = previewParent; p.Style = (p.Style | 0x40000000) & ~unchecked((int)0x80000000); } return p; }
    }
    void MonitorParentAndRetry() {
        if (previewParent != IntPtr.Zero) {
            if (!Native.IsWindow(previewParent)) { Close(); return; }
            Native.Rect r; if (Native.GetClientRect(previewParent, out r)) { Size size = new Size(Math.Max(1, r.Right), Math.Max(1, r.Bottom)); if (size != previousSize) { Size = size; previousSize = size; } }
        }
        if (failed && DateTime.UtcNow >= retryAfter) {
            failed = false;
            if (recreateBrowser || Browser == null || Browser.CoreWebView2 == null) { recreateBrowser = false; var unused = InitializeBrowser(); }
            else { try { NavigatePrimary(); } catch { recreateBrowser = true; ShowFailure(UiLanguage.T("WebView2 is not ready · retrying…","WebView2 chưa sẵn sàng · sẽ thử lại…")); } }
        }
    }
    internal async System.Threading.Tasks.Task InitializeBrowser() {
        if (initializing || IsDisposed) return; initializing = true;
        try {
            if (Browser != null) { Controls.Remove(Browser); Browser.Dispose(); }
            if (tempUserDataFolder != null) { Bootstrap.CleanupTempUserDataFolder(tempUserDataFolder); tempUserDataFolder = null; }
            Bootstrap.CleanupStaleTempFolders();
            Browser = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Black, TabStop = false };
            Controls.Add(Browser); Browser.BringToFront();
            string baseName = previewParent == IntPtr.Zero ? "WebView2-Saver" : "WebView2-Preview";
            string folder = Path.Combine(Bootstrap.LocalRoot, baseName);
            bool udfBusy = false;
            try {
                var environment = await CoreWebView2Environment.CreateAsync(null, folder, null);
                if (IsDisposed) return;
                await Browser.EnsureCoreWebView2Async(environment);
            } catch (COMException ex) {
                if (ex.HResult != unchecked((int)0x800700AA)) throw;
                udfBusy = true;
            }
            if (udfBusy) {
                if (IsDisposed) return;
                Bootstrap.Trace("webview-udf-busy-fallback");
                Controls.Remove(Browser); Browser.Dispose();
                Browser = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Black, TabStop = false };
                Controls.Add(Browser); Browser.BringToFront();
                tempUserDataFolder = Path.Combine(Bootstrap.LocalRoot, baseName + "-tmp-" + System.Diagnostics.Process.GetCurrentProcess().Id + "-" + Guid.NewGuid().ToString("N").Substring(0, 8));
                var fallbackEnvironment = await CoreWebView2Environment.CreateAsync(null, tempUserDataFolder, null);
                if (IsDisposed) return;
                await Browser.EnsureCoreWebView2Async(fallbackEnvironment);
            }
            if (IsDisposed) return;
            Browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            Browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
            Browser.CoreWebView2.Settings.AreBrowserAcceleratorKeysEnabled = false;
            Browser.CoreWebView2.Settings.IsStatusBarEnabled = false;
            Browser.CoreWebView2.Settings.IsZoomControlEnabled = false;
            Browser.CoreWebView2.Settings.IsWebMessageEnabled = false;
            Browser.CoreWebView2.IsMuted = true;
            Browser.CoreWebView2.NewWindowRequested += delegate(object sender, CoreWebView2NewWindowRequestedEventArgs e) { e.Handled = true; };
            Browser.CoreWebView2.PermissionRequested += delegate(object sender, CoreWebView2PermissionRequestedEventArgs e) { e.State = CoreWebView2PermissionState.Deny; };
            Browser.CoreWebView2.DownloadStarting += delegate(object sender, CoreWebView2DownloadStartingEventArgs e) { e.Cancel = true; };
            Browser.CoreWebView2.NavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs e) {
                Uri u; if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out u) || (u.Scheme != "http" && u.Scheme != "https") || u.GetLeftPart(UriPartial.Authority) != primary.GetLeftPart(UriPartial.Authority)) e.Cancel = true;
            };
            Browser.CoreWebView2.NavigationCompleted += NavigationCompleted;
            Browser.CoreWebView2.ProcessFailed += delegate { recreateBrowser = true; ShowFailure(UiLanguage.T("WebView2 was interrupted · retrying…","WebView2 bị gián đoạn · sẽ thử lại…")); };
            await Browser.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync("(()=>{const s=document.createElement('style');s.textContent='html,body,*{cursor:none!important}';document.addEventListener('DOMContentLoaded',()=>document.documentElement.appendChild(s),{once:true});})();");
            if (!IsDisposed) NavigatePrimary();
        } catch (Exception error) { Bootstrap.Trace("webview-init-failed", error); if (!IsDisposed) ShowFailure(UiLanguage.T("Unable to open WebView2. Microsoft Edge WebView2 Runtime is required · retrying…","Chưa mở được WebView2. Cần Microsoft Edge WebView2 Runtime · sẽ thử lại…")); }
        finally { initializing = false; }
    }
    void NavigatePrimary() { Ready = false; UsedFallback = false; primary = settings.BuildUrl(); Browser.Visible = true; Browser.CoreWebView2.Navigate(primary.AbsoluteUri); }
    void NavigationCompleted(object sender, CoreWebView2NavigationCompletedEventArgs e) {
        if (IsDisposed) return; LastHttpStatus = e.HttpStatusCode;
        Bootstrap.Trace("navigation HTTP=" + e.HttpStatusCode + " success=" + e.IsSuccess + " status=" + e.WebErrorStatus);
        if (e.HttpStatusCode == 404 && !UsedFallback) {
            Uri fallback = Settings.Fallback(primary);
            if (fallback != null) { UsedFallback = true; Browser.CoreWebView2.Navigate(fallback.AbsoluteUri); return; }
        }
        if (!e.IsSuccess || e.HttpStatusCode >= 400) { ShowFailure(UiLanguage.T("Unable to connect to dashboard · retrying in 15 seconds.","Chưa kết nối được dashboard · sẽ thử lại sau 15 giây.")); return; }
        Ready = true; failed = false; message.Visible = false; Browser.Visible = true;
        Bootstrap.Trace("ready");
    }
    void ShowFailure(string text) { Ready = false; failed = true; retryAfter = DateTime.UtcNow.AddSeconds(15); message.Text = text; message.Visible = true; message.BringToFront(); }
}
internal sealed class SaverContext : ApplicationContext {
    readonly List<Form> forms = new List<Form>(); InputGuard input; bool stopping, cursorHidden;
    public SaverContext(Settings settings) {
        SaverForm main = new SaverForm(settings, IntPtr.Zero); forms.Add(main);
        foreach (Screen screen in Screen.AllScreens) if (!screen.Primary) forms.Add(new Form { BackColor = Color.Black, FormBorderStyle = FormBorderStyle.None, ShowInTaskbar = false, StartPosition = FormStartPosition.Manual, Bounds = screen.Bounds, TopMost = true });
        foreach (Form f in forms) { f.FormClosed += delegate { ExitThread(); }; f.Show(); }
        main.Activate(); Cursor.Hide(); cursorHidden = true;
        try { input = new InputGuard(main.Handle); } catch { ExitThreadCore(); throw; }
    }
    protected override void ExitThreadCore() {
        if (stopping) return; stopping = true;
        if (input != null) input.Dispose(); if (cursorHidden) { Cursor.Show(); cursorHidden = false; }
        foreach (Form f in forms) if (!f.IsDisposed) { f.Close(); f.Dispose(); }
        base.ExitThreadCore();
    }
}
internal sealed class InputGuard : IDisposable {
    readonly Native.HookProc mouseProc, keyProc; IntPtr mouseHook, keyHook; readonly IntPtr closeWindow; readonly Native.Point origin; bool exiting;
    public InputGuard(IntPtr window) {
        closeWindow = window; Native.GetCursorPos(out origin);
        mouseProc = Mouse; keyProc = Key;
        mouseHook = Native.SetWindowsHookEx(14, mouseProc, Native.GetModuleHandle(null), 0);
        keyHook = Native.SetWindowsHookEx(13, keyProc, Native.GetModuleHandle(null), 0);
        if (mouseHook == IntPtr.Zero || keyHook == IntPtr.Zero) { Dispose(); throw new InvalidOperationException(UiLanguage.T("Unable to capture input","Không bắt được input")); }
    }
    internal static bool Moved(int x, int y, int ox, int oy) { long dx = (long)x - ox, dy = (long)y - oy; return dx * dx + dy * dy > 100; }
    internal static bool ExitMouse(int message, int x, int y, int ox, int oy) {
        return message == 0x0200 ? Moved(x,y,ox,oy) : message == 0x0201 || message == 0x0204 || message == 0x0207 || message == 0x020B || message == 0x020A || message == 0x020E;
    }
    internal static bool ExitKey(int message) { return message == 0x0100 || message == 0x0104; }
    void Exit() { if (!exiting) { exiting = true; Bootstrap.Trace("exit-on-input"); Native.PostMessage(closeWindow, 0x0010, IntPtr.Zero, IntPtr.Zero); } }
    IntPtr Mouse(int code, IntPtr w, IntPtr l) {
        if (code >= 0) { int m = w.ToInt32(); Native.Point p = m == 0x0200 ? (Native.Point)Marshal.PtrToStructure(l, typeof(Native.Point)) : origin; if (ExitMouse(m,p.X,p.Y,origin.X,origin.Y)) Exit(); }
        return Native.CallNextHookEx(mouseHook, code, w, l);
    }
    IntPtr Key(int code, IntPtr w, IntPtr l) { if (code >= 0 && ExitKey(w.ToInt32())) Exit(); return Native.CallNextHookEx(keyHook, code, w, l); }
    public void Dispose() { if (mouseHook != IntPtr.Zero) { Native.UnhookWindowsHookEx(mouseHook); mouseHook = IntPtr.Zero; } if (keyHook != IntPtr.Zero) { Native.UnhookWindowsHookEx(keyHook); keyHook = IntPtr.Zero; } }
}
internal static class Native {
    [StructLayout(LayoutKind.Sequential)] internal struct Rect { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] internal struct Point { public int X, Y; }
    internal delegate IntPtr HookProc(int code, IntPtr w, IntPtr l);
    [DllImport("user32.dll", SetLastError = true)] internal static extern IntPtr SetParent(IntPtr child, IntPtr parent);
    [DllImport("user32.dll")] internal static extern IntPtr GetParent(IntPtr h);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] internal static extern IntPtr GetWindowLongPtr(IntPtr h, int index);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] internal static extern IntPtr SetWindowLongPtr(IntPtr h, int index, IntPtr value);
    [DllImport("user32.dll")] internal static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int height, uint flags);
    [DllImport("user32.dll")] internal static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] internal static extern bool GetClientRect(IntPtr h, out Rect r);
    [DllImport("user32.dll")] internal static extern bool GetCursorPos(out Point p);
    [DllImport("user32.dll")] internal static extern IntPtr SetWindowsHookEx(int id, HookProc proc, IntPtr module, uint thread);
    [DllImport("user32.dll")] internal static extern bool UnhookWindowsHookEx(IntPtr hook);
    [DllImport("user32.dll")] internal static extern IntPtr CallNextHookEx(IntPtr hook, int code, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] internal static extern bool PostMessage(IntPtr h, uint message, IntPtr w, IntPtr l);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] internal static extern IntPtr GetModuleHandle(string name);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] static extern IntPtr GetWindowDpiAwarenessContext(IntPtr h);
    internal static void ConfigureDpi(IntPtr parent) {
        try { if (parent != IntPtr.Zero) SetThreadDpiAwarenessContext(GetWindowDpiAwarenessContext(parent)); else SetProcessDpiAwarenessContext(new IntPtr(-4)); }
        catch (EntryPointNotFoundException) { if (parent == IntPtr.Zero) SetProcessDPIAware(); }
    }
}
}
