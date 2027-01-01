using System.IO;

namespace PhysicsDesktop
{
    /// <summary>Small questions about the disk.</summary>
    static class PathCheck
    {
        /// <summary>Whether there is a file or a folder with that path.</summary>
        public static bool IsTaken(string path)
        {
            return File.Exists(path) || Directory.Exists(path);
        }

        /// <summary>A path inside the folder that does not exist yet, adding a number if needed.</summary>
        public static string FirstFree(string folder, string name, string extension)
        {
            return Path.Combine(folder, FileNames.FirstFree(name, extension, n => IsTaken(Path.Combine(folder, n))));
        }
    }
}
