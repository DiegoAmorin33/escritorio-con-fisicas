using System;
using System.Windows.Forms;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>The menu of the icon next to the clock.</summary>
    static class TrayMenu
    {
        /// <summary>Creates it in the current language. The checks and the changing texts are updated each time it opens.</summary>
        public static ContextMenuStrip Create(DesktopWindow desktop, AnimatedWallpaper animatedWallpaper, UsageMonitor usage, UpdateService updates)
        {
            var menu = new ContextMenuStrip();
            Add(menu, T("Ajustes"), () => desktop.ShowAndSend(new { t = "panel" }));
            Add(menu, T("Mover archivos (activar o terminar)"), () => desktop.ShowAndSend(new { t = "modo" }));
            var pause = Add(menu, PauseText(desktop), desktop.TogglePause);
            var wallpaper = Add(menu, T("Ver el fondo animado (Wallpaper Engine)"), animatedWallpaper.Toggle);
            var startup = Add(menu, T("Arrancar con Windows"), ToggleWindowsStartup);
            var overlay = Add(menu, T("Ver siempre cuánto consume"), usage.ToggleOverlay);
            menu.Items.Add(new ToolStripSeparator());
            var update = Add(menu, UpdateText(updates), async () => await desktop.UpdateOrRestart());
            var automatic = Add(menu, T("Actualizar solo"), () => UserSettings.UpdatesAutomatically = !UserSettings.UpdatesAutomatically);
            menu.Items.Add(new ToolStripSeparator());
            Add(menu, T("Salir"), async () => await desktop.SaveAndClose());

            menu.Opening += (s, e) =>
            {
                pause.Text = PauseText(desktop);
                wallpaper.Checked = animatedWallpaper.IsActive;
                startup.Checked = WindowsStartup.IsEnabled;
                overlay.Checked = usage.IsOverlayVisible;
                update.Text = UpdateText(updates);
                update.Enabled = !updates.IsChecking;
                automatic.Checked = UserSettings.UpdatesAutomatically;
            };
            return menu;
        }

        static ToolStripMenuItem Add(ContextMenuStrip menu, string text, Action onClick)
        {
            var item = new ToolStripMenuItem(text, null, (s, e) => onClick());
            menu.Items.Add(item);
            return item;
        }

        static string PauseText(DesktopWindow desktop)
        {
            return desktop.Visible ? T("Ver mi escritorio normal") : T("Volver al escritorio con físicas");
        }

        static string UpdateText(UpdateService updates)
        {
            if (updates.InstalledVersion != null)
            {
                return T("Reiniciar para usar la versión {0}", updates.InstalledVersion);
            }
            return updates.IsChecking ? T("Buscando actualizaciones…") : T("Buscar actualizaciones");
        }

        static void ToggleWindowsStartup()
        {
            if (WindowsStartup.IsEnabled)
            {
                WindowsStartup.Disable();
            }
            else
            {
                WindowsStartup.Enable();
            }
        }
    }
}
