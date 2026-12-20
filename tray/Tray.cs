using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
[assembly: System.Reflection.AssemblyVersion("1.2.1.0")]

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

class Tray : ApplicationContext {
 [DllImport("kernel32.dll", SetLastError=true)] static extern IntPtr CreateJobObject(IntPtr a,string n);
 [DllImport("kernel32.dll", SetLastError=true)] static extern bool SetInformationJobObject(IntPtr j,int c,IntPtr p,uint s);
 [DllImport("kernel32.dll", SetLastError=true)] static extern bool AssignProcessToJobObject(IntPtr j,IntPtr p);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
 [StructLayout(LayoutKind.Sequential)] struct Basic { public long a,b; public uint flags; public UIntPtr min,max; public uint count; public UIntPtr affinity; public uint priority,scheduling; }
 [StructLayout(LayoutKind.Sequential)] struct Limits { public Basic basic; public ulong r1,r2,r3,r4,r5,r6; public UIntPtr p1,p2,p3,p4; }
 EventWaitHandle stopEvent, exitEvent; System.Windows.Forms.Timer timer; Process child; IntPtr job; NotifyIcon icon; int port; string root;
 Tray(int p) {
  port=p; root=AppDomain.CurrentDomain.BaseDirectory;
  job=CreateJobObject(IntPtr.Zero,null);
  var limits=new Limits(); limits.basic.flags=0x2000;
  int size=Marshal.SizeOf(limits); IntPtr mem=Marshal.AllocHGlobal(size);
  try { Marshal.StructureToPtr(limits,mem,false); if(job==IntPtr.Zero || !SetInformationJobObject(job,9,mem,(uint)size)) throw new Exception(UiLanguage.T("Unable to create the process management job.","Không tạo được job quản lý tiến trình.")); } finally { Marshal.FreeHGlobal(mem); }
  icon=new NotifyIcon { Icon=SystemIcons.Application, Text="E-ink Dashboard", Visible=true };
  var menu=new ContextMenuStrip();
  menu.Items.Add(UiLanguage.T("Start dashboard","Khởi động dashboard"),null,(s,e)=>Start());
  menu.Items.Add(UiLanguage.T("Stop dashboard","Dừng dashboard"),null,(s,e)=>Stop());
  menu.Items.Add(UiLanguage.T("Open Admin","Mở Admin"),null,(s,e)=>Process.Start("http://localhost:"+port+"/admin"));
  menu.Items.Add(UiLanguage.T("Windows screensaver settings","Cài đặt screensaver Windows"),null,(s,e)=>Process.Start("control.exe","desk.cpl,,@screensaver"));
  menu.Items.Add(UiLanguage.T("Exit","Thoát"),null,(s,e)=>ExitThread()); icon.ContextMenuStrip=menu;
  stopEvent=new EventWaitHandle(false,EventResetMode.AutoReset,"Local\\EinkTrayStop-"+port); exitEvent=new EventWaitHandle(false,EventResetMode.AutoReset,"Local\\EinkTrayExit-"+port); timer=new System.Windows.Forms.Timer { Interval=100 }; timer.Tick+=(s,e)=>{ if(stopEvent.WaitOne(0)) Stop(); if(exitEvent.WaitOne(0)) ExitThread(); }; timer.Start();
  Start();
 }
 void Start() { try {
  if(child!=null && !child.HasExited) return;
  using(var probe=new TcpClient()) { try { probe.Connect("127.0.0.1",port); throw new InvalidOperationException(UiLanguage.T("Port is already in use. The existing process will not be managed.","Cổng đang được dùng. Không quản lý tiến trình có sẵn.")); } catch(SocketException) {} }
  var info=new ProcessStartInfo(Path.Combine(root,"runtime","node.exe"),"server.js") { WorkingDirectory=Path.Combine(root,"dashboard"),UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true };
  info.EnvironmentVariables["PORT"]=port.ToString(); info.EnvironmentVariables["DISABLE_NTP"]="1";
  child=Process.Start(info);
  if(!AssignProcessToJobObject(job,child.Handle)) { child.Kill(); child.WaitForExit(); throw new Exception(UiLanguage.T("Unable to assign the process to the job.","Không gắn được tiến trình vào job.")); }
  child.OutputDataReceived+=(s,e)=>{}; child.ErrorDataReceived+=(s,e)=>{}; child.BeginOutputReadLine();child.BeginErrorReadLine();
 } catch(Exception ex) { MessageBox.Show(ex.Message,"E-ink Dashboard"); } }
 void Stop() { if(child!=null) { try { if(!child.HasExited) { child.Kill();child.WaitForExit(5000); } } finally { child.Dispose();child=null; } } }
 protected override void ExitThreadCore() { timer.Stop();timer.Dispose();stopEvent.Dispose();exitEvent.Dispose();Stop();icon.Visible=false;icon.Dispose();CloseHandle(job);base.ExitThreadCore(); }
 [STAThread] static void Main(string[] args) {
  int p=3001;
  if(args.Length==2 && (args[0]=="--stop" || args[0]=="--exit") && int.TryParse(args[1],out p)) { try { using(var ev=EventWaitHandle.OpenExisting("Local\\EinkTray"+(args[0]=="--stop"?"Stop-":"Exit-")+p)) ev.Set(); } catch(WaitHandleCannotBeOpenedException) {} return; }
  if(args.Length>0 && (args.Length!=2 || args[0]!="--port" || !int.TryParse(args[1],out p) || p<1024 || p>65535)) return;
  bool owned; using(var mutex=new Mutex(true,"Local\\EinkDashboardTray-"+p,out owned)) {
   if(!owned) return;
   Application.EnableVisualStyles(); Application.Run(new Tray(p));mutex.ReleaseMutex();
  }
 }
}
