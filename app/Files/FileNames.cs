using System;
using System.IO;

namespace PhysicsDesktop
{
    /// <summary>Rules about file names, without touching the disk.</summary>
    static class FileNames
    {
        /// <summary>Removes what Windows would ignore: spaces around the name, and dots at the end.</summary>
        public static string Clean(string name)
        {
            return (name ?? "").Trim().TrimEnd('.', ' ');
        }

        public static bool IsValid(string cleanName)
        {
            return cleanName != "" && cleanName.IndexOfAny(Path.GetInvalidFileNameChars()) < 0;
        }

        /// <summary>
        /// If Windows hides the extension ("photo" instead of "photo.png"), the user does not write it when renaming:
        /// it has to be put back so that the file keeps its type.
        /// </summary>
        public static string RestoreHiddenExtension(string newName, string realName, string shownName)
        {
            bool isExtensionHidden = realName.Length > shownName.Length
                && realName.StartsWith(shownName, StringComparison.OrdinalIgnoreCase);
            return isExtensionHidden ? newName + realName.Substring(shownName.Length) : newName;
        }

        /// <summary>The name or, if it is taken, the first free one: "Name (2).txt", "Name (3).txt"…</summary>
        public static string FirstFree(string name, string extension, Func<string, bool> isTaken)
        {
            var candidate = name + extension;
            for (int i = 2; isTaken(candidate); i++)
            {
                candidate = name + " (" + i + ")" + extension;
            }
            return candidate;
        }

        /// <summary>Whether a Windows path is inside a folder, at any depth. The folder itself does not count.</summary>
        public static bool IsInside(string path, string folder)
        {
            return path.StartsWith(folder.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase);
        }
    }
}
