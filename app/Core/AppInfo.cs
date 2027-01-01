using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Name and version of the program, as the user sees them.</summary>
    static class AppInfo
    {
        /// <summary>Internal name, used for the .exe, the data folder and the registry key.</summary>
        public const string Id = "EscritorioFisico";

        public const string ExeName = Id + ".exe";

        public static readonly System.Version FullVersion = typeof(AppInfo).Assembly.GetName().Version;

        /// <summary>Three numbers, such as "0.9.21".</summary>
        public static readonly string Version = FullVersion.ToString(3);

        public static string Title
        {
            get { return T("Escritorio con físicas"); }
        }
    }
}
