using System;
using System.IO;
using System.Windows.Forms;
using Microsoft.Win32;

namespace PhysicsDesktop
{
    /// <summary>The "Start with Windows" option: a value in the registry key where Windows looks when signing in.</summary>
    static class WindowsStartup
    {
        const string KeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";

        /// <summary>A program opened from inside a ZIP lives in the temporary folder, and will disappear.</summary>
        public static bool RunsFromTemporaryFolder
        {
            get { return Application.ExecutablePath.StartsWith(Path.GetTempPath(), StringComparison.OrdinalIgnoreCase); }
        }

        /// <summary>A path of the .exe that will still be there next time.</summary>
        static string PermanentExePath
        {
            get { return RunsFromTemporaryFolder ? Path.Combine(AppPaths.DataFolder, AppInfo.ExeName) : Application.ExecutablePath; }
        }

        public static bool IsEnabled
        {
            get
            {
                using (var key = Registry.CurrentUser.OpenSubKey(KeyPath))
                {
                    return key?.GetValue(AppInfo.Id) is string value
                        && value.Trim('"').Equals(PermanentExePath, StringComparison.OrdinalIgnoreCase);
                }
            }
        }

        public static void Enable()
        {
            using (var key = Registry.CurrentUser.CreateSubKey(KeyPath))
            {
                if (RunsFromTemporaryFolder)
                {
                    File.Copy(Application.ExecutablePath, PermanentExePath, true);
                }
                key.SetValue(AppInfo.Id, "\"" + PermanentExePath + "\"");
            }
        }

        public static void Disable()
        {
            using (var key = Registry.CurrentUser.CreateSubKey(KeyPath))
            {
                key.DeleteValue(AppInfo.Id, false);
            }
        }

        /// <summary>If another version already started with Windows, this one takes its place. True if it did.</summary>
        public static bool TakeOverFromOtherVersion()
        {
            try
            {
                if (!IsAnyVersionEnabled() || IsEnabled)
                {
                    return false;
                }
                Enable();
                return true;
            }
            catch (Exception)
            {
                return false;
            }
        }

        static bool IsAnyVersionEnabled()
        {
            using (var key = Registry.CurrentUser.OpenSubKey(KeyPath))
            {
                return key?.GetValue(AppInfo.Id) is string;
            }
        }
    }
}
