using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>Chooses which release to install from the list that the GitHub API gives, already read as dictionaries.</summary>
    static class ReleaseSelector
    {
        /// <summary>The release with the highest number, or null if none is newer than the current one.</summary>
        /// <param name="downloadsUrl">How download addresses must begin. Anything hosted elsewhere is ignored, for safety.</param>
        public static Release FindNewest(IEnumerable<Dictionary<string, object>> releases, Version current, string downloadsUrl)
        {
            Release newest = null;
            var newestVersion = VersionNumber.Normalize(current);
            foreach (var release in releases)
            {
                if (IsTrue(release, "draft") || IsTrue(release, "prerelease"))
                {
                    continue;
                }
                if (!VersionNumber.TryParseTag(TextOf(release, "tag_name"), out var version) || version <= newestVersion)
                {
                    continue;
                }
                var asset = FindProgramZip(release, downloadsUrl);
                if (asset == null)
                {
                    continue;
                }
                newestVersion = version;
                newest = new Release
                {
                    Version = version,
                    DownloadUrl = TextOf(asset, "browser_download_url"),
                    Digest = TextOf(asset, "digest")
                };
            }
            return newest;
        }

        static Dictionary<string, object> FindProgramZip(Dictionary<string, object> release, string downloadsUrl)
        {
            if (!release.TryGetValue("assets", out var assets) || !(assets is IEnumerable list))
            {
                return null;
            }
            return list.OfType<Dictionary<string, object>>().FirstOrDefault(asset => IsProgramZip(asset, downloadsUrl));
        }

        static bool IsProgramZip(Dictionary<string, object> asset, string downloadsUrl)
        {
            var name = TextOf(asset, "name");
            var url = TextOf(asset, "browser_download_url");
            return name != null && url != null
                && name.StartsWith("EscritorioFisico", StringComparison.OrdinalIgnoreCase)
                && name.EndsWith(".zip", StringComparison.OrdinalIgnoreCase)
                && url.StartsWith(downloadsUrl, StringComparison.OrdinalIgnoreCase);
        }

        static string TextOf(Dictionary<string, object> fields, string name)
        {
            return fields.TryGetValue(name, out var value) ? value as string : null;
        }

        static bool IsTrue(Dictionary<string, object> fields, string name)
        {
            return fields.TryGetValue(name, out var value) && value is bool flag && flag;
        }
    }
}
