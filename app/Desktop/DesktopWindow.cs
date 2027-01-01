using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>
    /// Borderless window, always behind the others, that covers the normal desktop without changing it:
    /// when it is hidden or closed, the Windows desktop appears just as it was.
    /// It creates all the other parts and connects them.
    /// </summary>
    sealed class DesktopWindow : Form
    {
        /// <summary>Windows sends this message to all windows when Explorer restarts.</summary>
        static readonly int ExplorerRestartedMessage = User32.RegisterWindowMessage("TaskbarCreated");

        readonly Timer routineTimer = new Timer { Interval = 2000 };
        readonly PageLink page;
        readonly PageMessageRouter router = new PageMessageRouter();
        readonly BrowserView browser;
        readonly WindowOrder order;
        readonly WindowChangeWatcher windowChanges;
        readonly CoverageMonitor coverage;
        readonly AnimatedWallpaper animatedWallpaper;
        readonly BackgroundQueue backgroundQueue = new BackgroundQueue();
        readonly KnownFiles knownFiles = new KnownFiles();
        readonly FolderReader folderReader;
        readonly DesktopReader desktopReader;
        readonly FileCommands fileCommands;
        readonly BackupCommands backups;
        readonly TrayIcon tray = new TrayIcon();
        readonly UsageMonitor usage;
        readonly UpdateService updates;
        bool hasStartFailed;

        public DesktopWindow()
        {
            page = new PageLink(this);
            browser = new BrowserView(this, page);
            order = new WindowOrder(this, page);
            coverage = new CoverageMonitor(this, page);
            windowChanges = new WindowChangeWatcher(page, OnOtherWindowChanged);
            animatedWallpaper = new AnimatedWallpaper(this, page, coverage);
            folderReader = new FolderReader(page, knownFiles, backgroundQueue, this);
            desktopReader = new DesktopReader(page, knownFiles, folderReader, animatedWallpaper, this);
            fileCommands = new FileCommands(page, knownFiles, desktopReader);
            backups = new BackupCommands(page);
            usage = new UsageMonitor(page, tray);
            updates = new UpdateService(page, tray);

            SetUpWindow();
            RegisterMessages();
            ListenToEvents();
            ShowTrayMenu();
        }

        /// <summary>Keeps it out of Alt+Tab.</summary>
        protected override CreateParams CreateParams
        {
            get
            {
                var parameters = base.CreateParams;
                parameters.ExStyle |= User32.ExStyleToolWindow;
                return parameters;
            }
        }

        public void TogglePause()
        {
            SetPaused(Visible);
        }

        /// <summary>Shows our desktop, if it was hidden, and tells something to the page.</summary>
        public void ShowAndSend(object message)
        {
            SetPaused(false);
            page.Send(message);
        }

        public async Task SaveAndClose()
        {
            await page.Save();
            CloseForGood();
        }

        /// <summary>If an update is already installed, starts using it. If not, looks for one.</summary>
        public async Task UpdateOrRestart()
        {
            if (updates.InstalledVersion == null)
            {
                await updates.Update(askedByUser: true);
                return;
            }
            await page.Save();
            if (updates.LaunchInstalledVersion())
            {
                CloseForGood();
            }
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            if (!StartupMode.UsesSimpleWindow)
            {
                MakeTransparent();
            }
        }

        /// <summary>Paints it black, which for the Windows compositor means transparent after MakeTransparent.</summary>
        protected override void OnPaintBackground(PaintEventArgs e)
        {
            if (StartupMode.UsesSimpleWindow)
            {
                base.OnPaintBackground(e);
                return;
            }
            var deviceContext = e.Graphics.GetHdc();
            try
            {
                var area = new User32.Rect { Right = ClientSize.Width, Bottom = ClientSize.Height };
                User32.FillRect(deviceContext, ref area, Gdi32.GetStockObject(Gdi32.BlackBrush));
            }
            finally
            {
                e.Graphics.ReleaseHdc(deviceContext);
            }
        }

        protected override void OnSizeChanged(EventArgs e)
        {
            base.OnSizeChanged(e);
            browser.UpdateBounds();
        }

        protected override void OnLocationChanged(EventArgs e)
        {
            base.OnLocationChanged(e);
            browser.UpdatePosition();
        }

        protected override void OnVisibleChanged(EventArgs e)
        {
            base.OnVisibleChanged(e);
            browser.UpdateVisibility();
            animatedWallpaper.UpdateWindowsIcons();
        }

        protected override void OnActivated(EventArgs e)
        {
            base.OnActivated(e);
            browser.Focus();
        }

        protected override async void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            FitToScreen();
            Log.Write("ventana creada");
            windowChanges.Start();
            try
            {
                await StartWithRetry();
            }
            catch (WebView2RuntimeNotFoundException)
            {
                Log.Write("falta WebView2");
                FailStart(ExitCodes.WebViewMissing);
            }
            catch (Exception ex)
            {
                Log.Write(ex.ToString());
                FailStart(ExitCodes.StartFailed);
            }
        }

        protected override void WndProc(ref Message m)
        {
            if (ExplorerMenu.HandleMessage(ref m))
            {
                return;
            }
            order.StayBehindOnClick(ref m);
            if (m.Msg == ExplorerRestartedMessage && ExplorerRestartedMessage != 0)
            {
                animatedWallpaper.OnExplorerRestarted();
                BeginInvoke((Action)SettleAfterExplorerRestart);
            }
            base.WndProc(ref m);
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            page.IsClosing = true;
            animatedWallpaper.UpdateWindowsIcons();
            tray.Remove();
            windowChanges.Stop();
            routineTimer.Stop();
            usage.Stop();
            SystemEvents.SessionSwitch -= OnSessionSwitch;
            SystemEvents.DisplaySettingsChanged -= OnDisplayChanged;
            SystemEvents.UserPreferenceChanged -= OnUserPreferenceChanged;
            SystemEvents.SessionEnding -= OnSessionEnding;
            desktopReader.Stop();
            folderReader.Reset();
            backgroundQueue.Finish();
            browser.Close();
            base.OnFormClosed(e);
        }

        void SetUpWindow()
        {
            Text = AppInfo.Title;
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.Manual;
            BackColor = SystemColors.Desktop;
            Bounds = Screen.PrimaryScreen.WorkingArea;
        }

        void RegisterMessages()
        {
            router.On("ready", m => OnPageLoading());
            router.On("listo", m => OnPageReady());
            router.On("error", OnPageError);
            router.On("quieta", m => OnPagePaused(m.Flag("si")));
            router.On("idioma", m => ChangeLanguage(m.Text("v")));
            InstalledFonts.Register(router, page);
            desktopReader.Register(router);
            folderReader.Register(router);
            fileCommands.Register(router);
            backups.Register(router);
            new ThemeCommands(page).Register(router);
            new WindowsCommands(this, page, knownFiles, folderReader, desktopReader, fileCommands).Register(router);
            new IconChangerCommands(this, page, knownFiles, desktopReader).Register(router);
            new SearchCommands(page, knownFiles, backgroundQueue).Register(router);
            new MovedFolderCommands(page, knownFiles, backgroundQueue).Register(router);
        }

        void ListenToEvents()
        {
            browser.MessageReceived += router.Dispatch;
            animatedWallpaper.Changed += desktopReader.SendWallpaper;
            tray.DoubleClicked += TogglePause;
            tray.BalloonClicked += async () =>
            {
                if (updates.InstalledVersion != null)
                {
                    await UpdateOrRestart();
                }
            };
            routineTimer.Tick += (s, e) =>
            {
                coverage.Update();
                backups.RequestIfDue();
                updates.CheckIfDue(isDesktopCovered: coverage.Level == CoverageLevel.Full);
            };
            SystemEvents.SessionSwitch += OnSessionSwitch;
            SystemEvents.DisplaySettingsChanged += OnDisplayChanged;
            SystemEvents.UserPreferenceChanged += OnUserPreferenceChanged;
            SystemEvents.SessionEnding += OnSessionEnding;
        }

        void ShowTrayMenu()
        {
            tray.Show(TrayMenu.Create(this, animatedWallpaper, usage, updates));
        }

        // ---------- Starting ----------

        /// <summary>The first attempt can fail if the browser of the previous version is still closing.</summary>
        async Task StartWithRetry()
        {
            try
            {
                await StartBrowser();
            }
            catch (COMException ex)
            {
                Log.Write("primer intento: " + ex);
                await Task.Delay(2500);
                await StartBrowser();
            }
        }

        async Task StartBrowser()
        {
            var pageFolder = Path.Combine(AppPaths.ProgramFolder, "web");
            if (!File.Exists(Path.Combine(pageFolder, "index.html")))
            {
                throw new Exception("No encuentro los archivos del programa en " + pageFolder);
            }
            await browser.Create();
            usage.BrowserEnvironment = browser.Environment;
            desktopReader.WatchFiles();
            Log.Write("carpetas vigiladas");
            if (StartupMode.WatchesAppearance)
            {
                TryWatchAppearance();
            }
            browser.LoadPage();
        }

        void TryWatchAppearance()
        {
            try
            {
                desktopReader.WatchAppearance();
                Log.Write("cambios de aspecto vigilados");
            }
            catch (Exception)
            {
                // Without notices, the icons are updated the next time the program is opened
            }
        }

        /// <summary>Closes with a code that tells the launcher to try another mode, or to explain the problem.</summary>
        void FailStart(int exitCode)
        {
            if (hasStartFailed)
            {
                return;
            }
            hasStartFailed = true;
            Environment.ExitCode = exitCode;
            CloseForGood();
        }

        // ---------- Messages from the page ----------

        /// <summary>The page has just loaded, for the first time or again, and needs everything from the beginning.</summary>
        void OnPageLoading()
        {
            page.MarkLoading();
            usage.IsPagePaused = false;
            routineTimer.Stop();
            coverage.Reset();
            folderReader.Reset();
            fileCommands.ForgetMoves();
            desktopReader.SendStart();
        }

        /// <summary>The page is showing the desktop: the launcher can close.</summary>
        void OnPageReady()
        {
            page.MarkReady();
            routineTimer.Start();
            usage.Start();
            if (WindowsStartup.TakeOverFromOtherVersion())
            {
                Log.Write("arranque con Windows puesto en esta versión");
            }
            ErrorReporter.DesktopIsRunning = true;
            Log.Write("en marcha");
            using (var signal = StartupMode.CreateRunningSignal())
            {
                signal.Set();
            }
            animatedWallpaper.UpdateWindowsIcons();
            page.Send(new { t = "tipos", lista = NewFiles.AvailableTypes().Select(type => new { ext = type.Extension, nombre = T(type.MenuName) }) });
        }

        void OnPageError(PageMessage message)
        {
            Log.Write("error en la página: " + message.Value("text"));
            if (!page.IsReady)
            {
                page.RunOnWindow(() => FailStart(ExitCodes.StartFailed));
            }
        }

        void OnPagePaused(bool isPaused)
        {
            usage.IsPagePaused = isPaused;
            usage.Measure();
        }

        void ChangeLanguage(string language)
        {
            Translations.ChosenLanguage = language;
            ShowTrayMenu();
            usage.Measure();
            page.Send(new { t = "idioma" });
        }

        // ---------- Place on the screen ----------

        /// <summary>Tells the compositor to respect the transparency of the window. An empty region turns off the blur.</summary>
        void MakeTransparent()
        {
            var emptyRegion = Gdi32.CreateRectRgn(0, 0, -1, -1);
            var blur = new DwmApi.BlurBehind { Flags = DwmApi.BlurEnableAndRegion, Enable = true, Region = emptyRegion };
            DwmApi.DwmEnableBlurBehindWindow(Handle, ref blur);
            Gdi32.DeleteObject(emptyRegion);
        }

        /// <summary>Fills the screen except for the taskbar.</summary>
        void FitToScreen()
        {
            var area = Screen.PrimaryScreen.WorkingArea;
            if (Bounds != area)
            {
                Bounds = area;
            }
            UpdateOrder();
        }

        void SetPaused(bool paused)
        {
            if (paused)
            {
                order.Reset();
                Hide();
            }
            else if (!Visible)
            {
                Show();
                FitToScreen();
            }
        }

        void CloseForGood()
        {
            if (!page.IsClosing)
            {
                page.IsClosing = true;
                Close();
            }
        }

        // ---------- Changes in Windows ----------

        void OnOtherWindowChanged()
        {
            UpdateOrder();
            coverage.Update();
        }

        void UpdateOrder()
        {
            order.Update();
            if (order.IsInFront)
            {
                usage.KeepOverlayOnTop();
            }
        }

        /// <summary>Explorer needs a moment to create its windows again.</summary>
        async void SettleAfterExplorerRestart()
        {
            await Task.Delay(3000);
            FitToScreen();
            animatedWallpaper.UpdateWindowsIcons();
        }

        void OnSessionSwitch(object sender, SessionSwitchEventArgs e)
        {
            coverage.OnSessionSwitch(e.Reason);
        }

        void OnDisplayChanged(object sender, EventArgs e)
        {
            FitToScreen();
            desktopReader.SendWallpaper();
        }

        void OnUserPreferenceChanged(object sender, UserPreferenceChangedEventArgs e)
        {
            bool isGeneral = e.Category == UserPreferenceCategory.General;
            bool canChangeWallpaper = e.Category == UserPreferenceCategory.Desktop || e.Category == UserPreferenceCategory.Color;
            if (!isGeneral && !canChangeWallpaper)
            {
                return;
            }
            FitToScreen();
            if (canChangeWallpaper && !animatedWallpaper.IsActive)
            {
                desktopReader.SendWallpaper();
            }
        }

        void OnSessionEnding(object sender, SessionEndingEventArgs e)
        {
            _ = page.Save();
        }
    }
}
