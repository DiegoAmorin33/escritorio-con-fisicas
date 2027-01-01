using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>
    /// Limits which folders the page can ask for: those on the desktop, at any depth, and those outside it
    /// that the user pointed to. The latter are remembered in a file.
    /// </summary>
    static class AllowedFolders
    {
        static readonly string ListFile = Path.Combine(AppPaths.DataFolder, "carpetas.txt");
        static HashSet<string> chosen = ReadChosen();

        /// <summary>Copy of the folders outside the desktop.</summary>
        public static string[] Chosen()
        {
            return chosen.ToArray();
        }

        public static void Allow(string folder)
        {
            if (Contains(folder))
            {
                return;
            }
            chosen = new HashSet<string>(chosen, StringComparer.OrdinalIgnoreCase) { folder };
            try
            {
                File.WriteAllLines(ListFile, chosen);
            }
            catch (Exception)
            {
                // It will only be valid until the program closes
            }
        }

        /// <summary>The path is made absolute first, so that ".." cannot be used to get out.</summary>
        public static bool Contains(string path)
        {
            try
            {
                var fullPath = Path.GetFullPath(path);
                return chosen.Any(folder => fullPath.Equals(folder, StringComparison.OrdinalIgnoreCase) || FileNames.IsInside(fullPath, folder))
                    || DesktopFolders.All().Any(folder => FileNames.IsInside(fullPath, folder));
            }
            catch (Exception)
            {
                return false; // Not a valid path
            }
        }

        static HashSet<string> ReadChosen()
        {
            var folders = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            try
            {
                if (File.Exists(ListFile))
                {
                    folders.UnionWith(File.ReadAllLines(ListFile).Where(line => line.Trim() != ""));
                }
            }
            catch (Exception)
            {
                // It starts with none
            }
            return folders;
        }
    }
}
