using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>Reads what is on the Windows desktop, which is two folders together: the user's and the one shared by all users.</summary>
    static class DesktopFolders
    {
        /// <summary>Where new files go.</summary>
        public static string Own
        {
            get { return Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory); }
        }

        public static string Shared
        {
            get { return Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory); }
        }

        public static string[] All()
        {
            return new[] { Own, Shared }
                .Where(folder => !string.IsNullOrEmpty(folder) && Directory.Exists(folder))
                .Distinct()
                .ToArray();
        }

        /// <summary>Everything on the desktop.</summary>
        public static List<string> Items()
        {
            var items = new List<string>();
            foreach (var folder in All())
            {
                try
                {
                    items.AddRange(ItemsIn(folder));
                }
                catch (Exception)
                {
                    // No permission to read it
                }
            }
            return items;
        }

        /// <summary>What Explorer shows in a folder, in the same order: first the subfolders, and then by name.</summary>
        public static List<string> ItemsIn(string folder)
        {
            var subfolders = new List<string>();
            var files = new List<string>();
            foreach (var path in Directory.GetFileSystemEntries(folder))
            {
                try
                {
                    var attributes = File.GetAttributes(path);
                    if ((attributes & (FileAttributes.Hidden | FileAttributes.System)) == 0)
                    {
                        bool isFolder = (attributes & FileAttributes.Directory) != 0;
                        (isFolder ? subfolders : files).Add(path);
                    }
                }
                catch (Exception)
                {
                    // It disappeared while reading
                }
            }
            subfolders.Sort(CompareNames);
            files.Sort(CompareNames);
            subfolders.AddRange(files);
            return subfolders;
        }

        static int CompareNames(string firstPath, string secondPath)
        {
            return Shell32.StrCmpLogicalW(Path.GetFileName(firstPath), Path.GetFileName(secondPath));
        }
    }
}
