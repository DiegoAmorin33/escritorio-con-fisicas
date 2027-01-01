using System;
using System.IO;
using System.Runtime.InteropServices;

namespace PhysicsDesktop
{
    /// <summary>What Explorer shows about a file.</summary>
    static class ShellFile
    {
        /// <summary>Attributes of a file that is only in the cloud: offline, or downloaded when it is opened.</summary>
        const int CloudAttributes = 0x441000;

        /// <summary>The name as Explorer shows it: without the extension, if the user has them hidden.</summary>
        public static string DisplayName(string path)
        {
            var info = new Shell32.FileInfo();
            var result = Shell32.SHGetFileInfo(path, 0, ref info, (uint)Marshal.SizeOf(info), Shell32.InfoDisplayName);
            return result != IntPtr.Zero && !string.IsNullOrEmpty(info.DisplayName) ? info.DisplayName : Path.GetFileName(path);
        }

        /// <summary>Opens the Properties window of Windows.</summary>
        public static bool ShowProperties(IntPtr window, string path)
        {
            return Shell32.SHObjectProperties(window, Shell32.ObjectIsFilePath, path, null);
        }

        /// <summary>These files must not be read, because reading them would download them.</summary>
        public static bool IsOnlyInCloud(string path)
        {
            try
            {
                return ((int)File.GetAttributes(path) & CloudAttributes) != 0;
            }
            catch (Exception)
            {
                return true;
            }
        }
    }
}
