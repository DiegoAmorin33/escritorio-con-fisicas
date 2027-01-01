using System;
using System.Drawing;
using Microsoft.Win32;

namespace PhysicsDesktop
{
    /// <summary>Settings of the Windows part, kept in the registry of the current user. The page keeps its own.</summary>
    static class UserSettings
    {
        const string KeyPath = @"Software\" + AppInfo.Id;

        /// <summary>Language code, or null if it was never chosen.</summary>
        public static string Language
        {
            get { return Read("Idioma") as string; }
            set { Write("Idioma", value); }
        }

        /// <summary>Null means "not chosen": then it depends on whether Wallpaper Engine is open.</summary>
        public static bool? AnimatedWallpaper
        {
            get { return ReadFlag("FondoAnimado"); }
            set { Write("FondoAnimado", value == true ? 1 : 0); }
        }

        /// <summary>True while the Windows icons are hidden because of us. It survives a crash, so that the next start gives them back.</summary>
        public static bool HasHiddenWindowsIcons
        {
            get { return ReadFlag("IconosOcultos") ?? false; }
            set { Write("IconosOcultos", value ? 1 : 0); }
        }

        public static bool UpdatesAutomatically
        {
            get { return ReadFlag("Actualizar") ?? true; }
            set { Write("Actualizar", value ? 1 : 0); }
        }

        public static bool ShowsUsageOverlay
        {
            get { return ReadFlag("Contador") ?? false; }
            set { Write("Contador", value ? 1 : 0); }
        }

        /// <summary>Where the user left the usage overlay, or null.</summary>
        public static Point? UsageOverlayLocation
        {
            get { return Read("ContadorX") is int x && Read("ContadorY") is int y ? new Point(x, y) : (Point?)null; }
            set
            {
                Write("ContadorX", value.Value.X);
                Write("ContadorY", value.Value.Y);
            }
        }

        /// <summary>The startup mode that worked last time, as "version|mode". Null deletes it.</summary>
        public static string StartupMode
        {
            get { return Read("Forma") as string; }
            set
            {
                if (value != null)
                {
                    Write("Forma", value);
                    return;
                }
                using (var key = Registry.CurrentUser.CreateSubKey(KeyPath))
                {
                    key.DeleteValue("Forma", false);
                }
            }
        }

        static bool? ReadFlag(string name)
        {
            return Read(name) is int number ? number != 0 : (bool?)null;
        }

        static object Read(string name)
        {
            using (var key = Registry.CurrentUser.OpenSubKey(KeyPath))
            {
                return key?.GetValue(name);
            }
        }

        static void Write(string name, object value)
        {
            using (var key = Registry.CurrentUser.CreateSubKey(KeyPath))
            {
                key.SetValue(name, value);
            }
        }
    }
}
