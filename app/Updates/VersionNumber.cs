using System;

namespace PhysicsDesktop
{
    /// <summary>Version numbers, compared as numbers and not as text: 0.9.9 is older than 0.9.10.</summary>
    static class VersionNumber
    {
        /// <summary>Reads a tag such as "v1.0" or "0.9.21". False if it is not a version.</summary>
        public static bool TryParseTag(string tag, out Version version)
        {
            if (!Version.TryParse((tag ?? "").TrimStart('v', 'V'), out version))
            {
                return false;
            }
            version = Normalize(version);
            return true;
        }

        /// <summary>Always three numbers, so that 1.0, 1.0.0 and 1.0.0.0 are the same version.</summary>
        public static Version Normalize(Version version)
        {
            return new Version(version.Major, version.Minor, Math.Max(0, version.Build));
        }
    }
}
