using System;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace PhysicsDesktop
{
    /// <summary>The browser (WebView2) that shows the page and fills the whole window.</summary>
    sealed class BrowserView
    {
        readonly Form window;
        readonly PageLink page;
        CoreWebView2Controller controller;

        /// <summary>Only in the simple window: the browser goes in a normal panel instead of in the transparent window.</summary>
        Panel panel;

        public BrowserView(Form window, PageLink page)
        {
            this.window = window;
            this.page = page;
        }

        public CoreWebView2Environment Environment { get; private set; }

        public event Action<PageMessage> MessageReceived;

        /// <summary>Starts the browser, without loading the page yet.</summary>
        public async Task Create()
        {
            CoreWebView2Environment.SetLoaderDllFolderPath(AppPaths.ProgramFolder);
            if (StartupMode.UsesSimpleWindow)
            {
                AddPanel();
                await Task.Delay(1500); // Lets the browser of the previous attempt finish closing
            }
            var profileFolder = StartupMode.UsesCleanProfile ? Path.Combine(AppPaths.DataFolder, "limpio") : AppPaths.DataFolder;
            var options = new CoreWebView2EnvironmentOptions(StartupMode.AvoidsGraphicsCard ? "--disable-gpu" : null);
            Environment = await CoreWebView2Environment.CreateAsync(null, profileFolder, options);
            Log.Write("WebView2 " + Environment.BrowserVersionString);

            controller = await Environment.CreateCoreWebView2ControllerAsync(panel != null ? panel.Handle : window.Handle);
            Log.Write("vista creada");
            if (!StartupMode.UsesSimpleWindow)
            {
                controller.DefaultBackgroundColor = Color.Transparent;
            }
            controller.AllowExternalDrop = false;
            controller.Bounds = window.ClientRectangle;
            controller.IsVisible = window.Visible;
            page.Browser = controller.CoreWebView2;
            TurnOffBrowserFeatures(page.Browser.Settings);
            Isolate(page.Browser);
            Listen(page.Browser);
            Log.Write("opciones puestas");
        }

        public void LoadPage()
        {
            page.Browser.NavigationCompleted += (s, e) =>
                Log.Write("página cargada: " + (e.IsSuccess ? "bien" : e.WebErrorStatus.ToString()));
            page.Browser.Navigate(PageAddress.ForBuild(AppPaths.BuildId));
            Log.Write("cargando la página");
        }

        public void UpdateBounds()
        {
            if (controller != null)
            {
                controller.Bounds = window.ClientRectangle;
            }
        }

        public void UpdatePosition()
        {
            controller?.NotifyParentWindowPositionChanged();
        }

        /// <summary>While the window is hidden the browser stops drawing.</summary>
        public void UpdateVisibility()
        {
            if (controller != null)
            {
                controller.IsVisible = window.Visible;
            }
        }

        public void Focus()
        {
            controller?.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
        }

        public void Close()
        {
            controller?.Close();
        }

        void AddPanel()
        {
            if (panel != null)
            {
                return;
            }
            panel = new Panel
            {
                Bounds = window.ClientRectangle,
                Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right
            };
            window.Controls.Add(panel);
        }

        /// <summary>So that it behaves like a desktop and not like a browser.</summary>
        static void TurnOffBrowserFeatures(CoreWebView2Settings settings)
        {
            settings.AreDefaultContextMenusEnabled = false;
            settings.AreDevToolsEnabled = false;
            settings.IsStatusBarEnabled = false;
            settings.IsZoomControlEnabled = false;
            settings.IsPinchZoomEnabled = false;
            settings.AreBrowserAcceleratorKeysEnabled = false;
            settings.IsSwipeNavigationEnabled = false;
            settings.IsPasswordAutosaveEnabled = false;
            settings.IsGeneralAutofillEnabled = false;
        }

        /// <summary>
        /// The site is the folder that holds all the versions, not the one of this version:
        /// see <see cref="PageAddress.ForBuild"/>. The browser cannot leave that site or ask for any permission.
        /// </summary>
        static void Isolate(CoreWebView2 browser)
        {
            browser.SetVirtualHostNameToFolderMapping(PageAddress.Host, AppPaths.VersionsFolder, CoreWebView2HostResourceAccessKind.DenyCors);
            browser.NavigationStarting += (s, e) =>
            {
                if (!PageAddress.IsOurs(e.Uri))
                {
                    e.Cancel = true;
                }
            };
            browser.NewWindowRequested += (s, e) => e.Handled = true;
            browser.PermissionRequested += (s, e) => e.State = CoreWebView2PermissionState.Deny;
        }

        void Listen(CoreWebView2 browser)
        {
            browser.WebMessageReceived += (s, e) =>
            {
                if (PageAddress.IsOurs(e.Source))
                {
                    MessageReceived?.Invoke(page.Read(e.TryGetWebMessageAsString()));
                }
            };
            browser.ProcessFailed += (s, e) =>
            {
                if (!page.IsClosing && e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited)
                {
                    browser.Reload();
                }
                Log.Write("se cerró un proceso del navegador: " + e.ProcessFailedKind);
            };
        }
    }
}
