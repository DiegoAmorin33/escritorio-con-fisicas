using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>
    /// The files that this program has sent to the page. The page can only ask to open, move or rename one of these,
    /// so even a faulty page could not touch the rest of the disk.
    /// </summary>
    sealed class KnownFiles
    {
        readonly HashSet<string> found = NewSet();
        HashSet<string> onDesktop = NewSet();

        /// <summary>What has been sent of each folder that was opened. The key is the folder.</summary>
        public Dictionary<string, HashSet<string>> InFolders { get; } =
            new Dictionary<string, HashSet<string>>(StringComparer.OrdinalIgnoreCase);

        public static HashSet<string> NewSet()
        {
            return new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        }

        public bool Contains(string path)
        {
            return path != null
                && (onDesktop.Contains(path)
                    || found.Contains(path)
                    || InFolders.Values.Any(files => files.Contains(path))
                    || IsAllowedFolder(path));
        }

        public bool IsOnDesktop(string path)
        {
            return onDesktop.Contains(path);
        }

        public static bool IsAllowedFolder(string path)
        {
            return AllowedFolders.Contains(path) && Directory.Exists(path);
        }

        public void SetDesktop(HashSet<string> paths)
        {
            onDesktop = paths;
        }

        /// <summary>Adds the results of a search.</summary>
        public void AddFound(IEnumerable<string> paths)
        {
            found.UnionWith(paths);
        }

        /// <summary>Notes a change of path, so that the file can be used at once, without waiting to read the folder again.</summary>
        public void Move(string from, string to)
        {
            onDesktop.Remove(from);
            foreach (var files in InFolders.Values)
            {
                files.Remove(from);
            }
            if (InFolders.TryGetValue(Path.GetDirectoryName(to), out var filesInTarget))
            {
                filesInTarget.Add(to);
            }
            else
            {
                onDesktop.Add(to);
            }
        }
    }
}
