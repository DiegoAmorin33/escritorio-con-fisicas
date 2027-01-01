using System;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Decides when to look for updates, installs them and tells the user.</summary>
    sealed class UpdateService
    {
        readonly PageLink page;
        readonly TrayIcon tray;

        /// <summary>Read before updating, because an update renames the open .exe.</summary>
        readonly string exePath = Application.ExecutablePath;

        DateTime lastCheck;

        public UpdateService(PageLink page, TrayIcon tray)
        {
            this.page = page;
            this.tray = tray;
        }

        /// <summary>The version already in place that will be used next time, or null.</summary>
        public Version InstalledVersion { get; private set; }

        public bool IsChecking { get; private set; }

        /// <summary>Automatic check: once a day, some minutes after opening, and never while a full screen window is in front.</summary>
        public void CheckIfDue(bool isDesktopCovered)
        {
            var now = DateTime.UtcNow;
            if (isDesktopCovered || InstalledVersion != null || IsChecking)
            {
                return;
            }
            if ((now - page.ReadySince).TotalMinutes < 3 || (now - lastCheck).TotalHours < 24)
            {
                return;
            }
            lastCheck = now;
            if (UserSettings.UpdatesAutomatically && !WindowsStartup.RunsFromTemporaryFolder)
            {
                _ = Update(askedByUser: false);
            }
        }

        /// <summary>Looks for a new version and installs it. If the user did not ask for it, only a success is announced.</summary>
        public async Task Update(bool askedByUser)
        {
            if (IsChecking)
            {
                return;
            }
            IsChecking = true;
            lastCheck = DateTime.UtcNow;
            try
            {
                await FindAndInstall(askedByUser);
            }
            catch (Exception ex)
            {
                Log.Write("actualizar: " + ex.Message);
                AnnounceIf(askedByUser, T("No se pudo actualizar: {0}", ex.Message));
            }
            finally
            {
                IsChecking = false;
            }
        }

        async Task FindAndInstall(bool askedByUser)
        {
            var release = await ReleaseDownloader.FindNewerThan(AppInfo.FullVersion);
            if (release == null)
            {
                AnnounceIf(askedByUser, T("Tienes la última versión, la {0}.", AppInfo.Version));
                return;
            }
            if (WindowsStartup.RunsFromTemporaryFolder)
            {
                AnnounceIf(askedByUser, T("Hay una versión nueva, la {0}. Para actualizar, extrae antes el ZIP y abre el programa desde su carpeta.", release.Version));
                return;
            }
            var newExe = await Task.Run(() => ReleaseDownloader.Download(release, Path.Combine(AppPaths.DataFolder, "actualizar")));
            ExeReplacer.Replace(newExe, exePath);
            InstalledVersion = release.Version;
            Log.Write("actualizado a la " + release.Version);
            tray.ShowBalloon(T("La versión {0} ya está instalada. Haz clic aquí para usarla ahora, o se usará la próxima vez que lo abras.", release.Version));
        }

        /// <summary>Opens the installed version, which waits for this one to close. False if it could not be opened.</summary>
        public bool LaunchInstalledVersion()
        {
            try
            {
                ProcessLauncher.Start(exePath, "--relevo " + ProcessLauncher.CurrentProcessId);
                return true;
            }
            catch (Exception ex)
            {
                tray.ShowBalloon(T("No se pudo reiniciar: {0}", ex.Message));
                return false;
            }
        }

        void AnnounceIf(bool wanted, string text)
        {
            if (wanted)
            {
                tray.ShowBalloon(text);
            }
        }
    }
}
