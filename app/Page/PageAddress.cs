using System;

namespace PhysicsDesktop
{
    /// <summary>
    /// Address of the page. It is not on the internet: the browser takes "escritorio.example" from a folder on the disk.
    /// The name of the site must not change, because the browser keeps what the user saved under it.
    /// </summary>
    static class PageAddress
    {
        public const string Host = "escritorio.example";
        const string Site = "https://" + Host + "/";

        /// <summary>Whether an address belongs to the page. Nothing else may be opened or listened to.</summary>
        public static bool IsOurs(string address)
        {
            return address.StartsWith(Site, StringComparison.OrdinalIgnoreCase);
        }

        /// <summary>
        /// The build is part of the path, and so of the address of every script that the page loads.
        /// Otherwise the browser could mix scripts kept from an older version with the new ones.
        /// </summary>
        public static string ForBuild(string buildId)
        {
            return Site + buildId + "/web/index.html";
        }
    }
}
