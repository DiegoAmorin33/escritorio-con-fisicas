using System;
using System.IO;

namespace PhysicsDesktop
{
    /// <summary>Folders where the program keeps its things, all inside %LOCALAPPDATA%\EscritorioFisico.</summary>
    static class AppPaths
    {
        public static readonly string DataFolder = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), AppInfo.Id);

        /// <summary>Holds one subfolder with the extracted files of each version.</summary>
        public static readonly string VersionsFolder = Path.Combine(DataFolder, "programa");

        /// <summary>Unique for each build, so files of different versions never mix.</summary>
        public static readonly string BuildId = typeof(AppPaths).Module.ModuleVersionId.ToString("N");

        /// <summary>The extracted files of this version.</summary>
        public static readonly string ProgramFolder = Path.Combine(VersionsFolder, BuildId);

        public static readonly string LogFile = Path.Combine(DataFolder, "registro.txt");
    }
}
