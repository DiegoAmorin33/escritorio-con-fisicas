using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using Xunit;

namespace PhysicsDesktop.Tests
{
    /// <summary>Which version is downloaded, and how it takes the place of the old one.</summary>
    public class UpdateTests
    {
        const string DownloadsUrl = "https://github.com/owner/program/releases/download/";

        static readonly Version Current = new Version(0, 9, 9, 0);

        [Fact]
        public void Versions_are_compared_as_numbers()
        {
            VersionNumber.TryParseTag("0.9.9", out var older);
            VersionNumber.TryParseTag("0.9.10", out var newer);
            Assert.True(older < newer);
        }

        [Theory]
        [InlineData("v1.0", "1.0.0")]
        [InlineData("V0.9.21", "0.9.21")]
        [InlineData("1.2.3.4", "1.2.3")]
        public void Tags_become_three_numbers(string tag, string expected)
        {
            Assert.True(VersionNumber.TryParseTag(tag, out var version));
            Assert.Equal(expected, version.ToString());
        }

        [Theory]
        [InlineData("latest")]
        [InlineData("")]
        [InlineData(null)]
        public void Tags_that_are_not_versions_are_rejected(string tag)
        {
            Assert.False(VersionNumber.TryParseTag(tag, out _));
        }

        [Fact]
        public void The_highest_version_wins_whatever_the_order()
        {
            var newest = Find(CreateRelease("v0.9.10"), CreateRelease("v0.9.12"), CreateRelease("v0.9.11"));
            Assert.Equal(new Version(0, 9, 12), newest.Version);
        }

        [Fact]
        public void Nothing_is_found_if_the_current_version_is_the_latest()
        {
            Assert.Null(Find(CreateRelease("v0.9.9"), CreateRelease("v0.9.8")));
        }

        [Theory]
        [InlineData("draft")]
        [InlineData("prerelease")]
        public void Drafts_and_prereleases_are_ignored(string mark)
        {
            var release = CreateRelease("v2.0");
            release[mark] = true;
            Assert.Null(Find(release));
        }

        [Fact]
        public void A_download_from_another_repository_is_rejected()
        {
            Assert.Null(Find(CreateRelease("v2.0", url: "https://github.com/someone-else/program/releases/download/v2.0/EscritorioFisico.zip")));
        }

        [Fact]
        public void Only_the_zip_of_the_program_is_chosen()
        {
            Assert.Null(Find(CreateRelease("v2.0", fileName: "source.zip")));
            Assert.Null(Find(CreateRelease("v2.0", fileName: "EscritorioFisico.txt")));
        }

        [Fact]
        public void A_download_must_match_its_digest()
        {
            var data = Encoding.ASCII.GetBytes("abc");
            const string digestOfAbc = "sha256:BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD";
            Assert.True(DownloadCheck.Matches(data, digestOfAbc));
            Assert.True(DownloadCheck.Matches(data, null));
            Assert.False(DownloadCheck.Matches(data, "sha256:" + new string('0', 64)));
        }

        [Fact]
        public void The_new_exe_takes_the_place_of_the_current_one()
        {
            using var folder = new TemporaryFolder();
            var current = folder.AddFile("Program.exe", "old");
            var downloaded = folder.AddFile("update/new.exe", "new");

            ExeReplacer.Replace(downloaded, current);

            Assert.Equal("new", File.ReadAllText(current));
            Assert.Equal("old", File.ReadAllText(folder.PathOf("Program.anterior.exe")));
            Assert.False(File.Exists(downloaded));
        }

        [Fact]
        public void If_the_replacement_fails_the_current_exe_stays()
        {
            using var folder = new TemporaryFolder();
            var current = folder.AddFile("Program.exe", "old");
            folder.AddFile("Program.anterior.exe/a-folder-is-in-the-way.txt");
            var downloaded = folder.AddFile("update/new.exe", "new");

            Assert.ThrowsAny<Exception>(() => ExeReplacer.Replace(downloaded, current));

            Assert.Equal("old", File.ReadAllText(current));
            Assert.False(File.Exists(current + ".nuevo"));
        }

        static Release Find(params Dictionary<string, object>[] releases)
        {
            return ReleaseSelector.FindNewest(releases, Current, DownloadsUrl);
        }

        /// <summary>A release with the same shape as in the answer of GitHub.</summary>
        static Dictionary<string, object> CreateRelease(string tag, string fileName = "EscritorioFisico.zip", string url = null)
        {
            var asset = new Dictionary<string, object>
            {
                ["name"] = fileName,
                ["browser_download_url"] = url ?? DownloadsUrl + tag + "/" + fileName
            };
            return new Dictionary<string, object>
            {
                ["tag_name"] = tag,
                ["draft"] = false,
                ["prerelease"] = false,
                ["assets"] = new object[] { asset }
            };
        }
    }
}
