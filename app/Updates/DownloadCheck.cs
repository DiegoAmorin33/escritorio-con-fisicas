using System;
using System.Security.Cryptography;

namespace PhysicsDesktop
{
    /// <summary>Checks that a download arrived complete and unchanged.</summary>
    static class DownloadCheck
    {
        const string Sha256Prefix = "sha256:";

        /// <summary>Compares the data with a digest such as "sha256:…". True if there is no digest of that kind to compare with.</summary>
        public static bool Matches(byte[] data, string digest)
        {
            if (digest == null || !digest.StartsWith(Sha256Prefix))
            {
                return true;
            }
            using (var sha256 = SHA256.Create())
            {
                var actual = BitConverter.ToString(sha256.ComputeHash(data)).Replace("-", "");
                return string.Equals(actual, digest.Substring(Sha256Prefix.Length), StringComparison.OrdinalIgnoreCase);
            }
        }
    }
}
