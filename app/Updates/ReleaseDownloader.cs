using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Talks to GitHub: finds the latest published version, downloads it and checks that it really is this program.</summary>
    static class ReleaseDownloader
    {
        const string Repository = "DiegoAmorin33/escritorio-con-fisicas";
        const int QueryTimeoutSeconds = 30;
        const int DownloadTimeoutSeconds = 600;
        const int MaxExeBytes = 100 * 1024 * 1024;

        // Not constants, so that they can point to a local server when testing
        public static string QueryUrl = "https://api.github.com/repos/" + Repository + "/releases?per_page=30";
        public static string DownloadsUrl = "https://github.com/" + Repository + "/releases/download/";

        /// <summary>Null if nothing is published, or if the current version is already the latest.</summary>
        public static async Task<Release> FindNewerThan(Version current)
        {
            string json;
            using (var client = CreateClient())
            {
                try
                {
                    client.Encoding = Encoding.UTF8;
                    json = await WithTimeout(client, client.DownloadStringTaskAsync(QueryUrl), QueryTimeoutSeconds);
                }
                catch (WebException ex) when ((ex.Response as HttpWebResponse)?.StatusCode == HttpStatusCode.NotFound)
                {
                    return null;
                }
            }
            var releases = new JavaScriptSerializer { MaxJsonLength = 8000000 }.Deserialize<List<Dictionary<string, object>>>(json);
            return ReleaseSelector.FindNewest(releases, current, DownloadsUrl);
        }

        /// <summary>Leaves the new .exe, already checked, in the given folder and returns its path.</summary>
        public static async Task<string> Download(Release release, string folder)
        {
            byte[] zip;
            using (var client = CreateClient())
            {
                zip = await WithTimeout(client, client.DownloadDataTaskAsync(release.DownloadUrl), DownloadTimeoutSeconds);
            }
            if (!DownloadCheck.Matches(zip, release.Digest))
            {
                throw new InvalidDataException(T("la descarga llegó dañada"));
            }
            Directory.CreateDirectory(folder);
            var exePath = Path.Combine(folder, "nuevo.exe");
            ExtractExe(zip, exePath);
            if (!IsProgramVersion(exePath, release.Version))
            {
                File.Delete(exePath);
                throw new InvalidDataException(T("el programa del ZIP no es la versión {0}", release.Version));
            }
            return exePath;
        }

        static void ExtractExe(byte[] zip, string exePath)
        {
            using (var archive = new ZipArchive(new MemoryStream(zip), ZipArchiveMode.Read))
            {
                var entry = archive.Entries.FirstOrDefault(e => e.Name.Equals(AppInfo.ExeName, StringComparison.OrdinalIgnoreCase));
                if (entry == null || entry.Length > MaxExeBytes)
                {
                    throw new InvalidDataException(T("el ZIP no trae {0}", AppInfo.ExeName));
                }
                using (var source = entry.Open())
                using (var target = File.Create(exePath))
                {
                    source.CopyTo(target);
                }
            }
        }

        static bool IsProgramVersion(string exePath, Version expected)
        {
            var info = FileVersionInfo.GetVersionInfo(exePath);
            return info.InternalName == AppInfo.ExeName
                && Version.TryParse(info.FileVersion, out var version)
                && VersionNumber.Normalize(version) == expected;
        }

        /// <summary>GitHub rejects requests without a User-Agent.</summary>
        static WebClient CreateClient()
        {
            var client = new WebClient();
            client.Headers[HttpRequestHeader.UserAgent] = "EscritorioFisico";
            return client;
        }

        static async Task<TResult> WithTimeout<TResult>(WebClient client, Task<TResult> request, int seconds)
        {
            if (await Task.WhenAny(request, Task.Delay(seconds * 1000)) != request)
            {
                client.CancelAsync();
                throw new TimeoutException(T("la conexión tarda demasiado"));
            }
            return await request;
        }
    }
}
