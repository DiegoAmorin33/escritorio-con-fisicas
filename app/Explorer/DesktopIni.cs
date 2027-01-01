using System;
using System.Collections.Generic;

namespace PhysicsDesktop
{
    /// <summary>The hidden "desktop.ini" file where Windows keeps the icon that the user chose for a folder.</summary>
    static class DesktopIni
    {
        public const string FileName = "desktop.ini";

        public static bool HasIcon(IEnumerable<string> lines)
        {
            foreach (var line in lines)
            {
                int equals = line.IndexOf('=');
                if (equals < 0)
                {
                    continue;
                }
                var key = line.Substring(0, equals).Trim();
                var value = line.Substring(equals + 1).Trim();
                if (IsIconKey(key) && value != "")
                {
                    return true;
                }
            }
            return false;
        }

        static bool IsIconKey(string key)
        {
            return key.Equals("IconResource", StringComparison.OrdinalIgnoreCase)
                || key.Equals("IconFile", StringComparison.OrdinalIgnoreCase);
        }
    }
}
