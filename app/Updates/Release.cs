using System;

namespace PhysicsDesktop
{
    /// <summary>A published version that can be downloaded.</summary>
    sealed class Release
    {
        public Version Version;
        public string DownloadUrl;

        /// <summary>Fingerprint of the ZIP, such as "sha256:…", or null if GitHub does not give it.</summary>
        public string Digest;
    }
}
