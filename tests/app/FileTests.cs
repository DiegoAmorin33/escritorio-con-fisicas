using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using Xunit;

namespace PhysicsDesktop.Tests
{
    public class FileTests
    {
        [Fact]
        public void Names_are_cleaned_and_checked()
        {
            Assert.Equal("my file", FileNames.Clean("  my file. . "));
            Assert.True(FileNames.IsValid("my file"));
            Assert.False(FileNames.IsValid(""));
            Assert.False(FileNames.IsValid("a/b"));
        }

        [Theory]
        [InlineData("photo.png", "photo", "beach.png")] // Windows hides the extension
        [InlineData("photo.png", "photo.png", "beach")] // Windows shows it: the user has removed it
        public void A_hidden_extension_is_kept_when_renaming(string realName, string shownName, string expected)
        {
            Assert.Equal(expected, FileNames.RestoreHiddenExtension("beach", realName, shownName));
        }

        [Fact]
        public void A_taken_name_gets_the_first_free_number()
        {
            var taken = new[] { "New.txt", "New (2).txt" };
            Assert.Equal("New (3).txt", FileNames.FirstFree("New", ".txt", taken.Contains));
            Assert.Equal("Other.txt", FileNames.FirstFree("Other", ".txt", taken.Contains));
        }

        [Fact]
        public void A_folder_with_a_similar_name_is_not_inside()
        {
            Assert.True(FileNames.IsInside(@"C:\Desktop\Photos\a.png", @"c:\desktop"));
            Assert.False(FileNames.IsInside(@"C:\Desktop2\a.png", @"C:\Desktop"));
            Assert.False(FileNames.IsInside(@"C:\Desktop", @"C:\Desktop"));
        }

        [Fact]
        public void A_folder_has_its_own_icon_only_if_the_value_is_not_empty()
        {
            Assert.True(DesktopIni.HasIcon(new[] { "[.ShellClassInfo]", "iconresource = C:\\icons.dll,3" }));
            Assert.False(DesktopIni.HasIcon(new[] { "[.ShellClassInfo]", "IconFile=", "InfoTip=IconFile" }));
        }

        [Fact]
        public void The_password_of_a_zip_is_noticed()
        {
            using var folder = new TemporaryFolder();
            var zipPath = folder.PathOf("test.zip");
            using (var zip = ZipFile.Open(zipPath, ZipArchiveMode.Create))
            {
                zip.CreateEntry("first.txt");
                zip.CreateEntry("second.txt");
            }
            Assert.False(ZipEncryption.IsEncrypted(zipPath));

            MarkLastEntryAsEncrypted(zipPath);
            Assert.True(ZipEncryption.IsEncrypted(zipPath));
        }

        [Fact]
        public void The_search_ignores_accents_and_skips_what_is_directly_on_the_desktop()
        {
            using var desktop = new TemporaryFolder();
            desktop.AddFile("camion.txt");
            var expected = desktop.AddFile("Trips/Photos/El CAMIÓN rojo.png");
            var found = FileSearch.Find(new[] { desktop.Path }, "camion rojo", 10, 5000, () => false);
            Assert.Equal(new[] { expected }, found);
            Assert.Empty(FileSearch.Find(new[] { desktop.Path }, "camion", 10, 5000, () => true));
        }

        [Fact]
        public void A_renamed_folder_is_found_by_its_contents()
        {
            using var desktop = new TemporaryFolder();
            desktop.AddFile("Other/a.txt");
            desktop.AddFile("Archive/Holidays 2026/a.txt");
            desktop.AddFile("Archive/Holidays 2026/b.txt");
            var found = FindFolder(desktop, "a.txt", "b.txt", "deleted.txt");
            Assert.Equal(desktop.PathOf("Archive/Holidays 2026"), found);
        }

        [Fact]
        public void Without_known_contents_the_name_must_be_unique()
        {
            using var desktop = new TemporaryFolder();
            desktop.AddFile("One/Holidays/a.txt");
            Assert.Equal(desktop.PathOf("One/Holidays"), FindFolder(desktop));
            desktop.AddFile("Two/Holidays/b.txt");
            Assert.Null(FindFolder(desktop));
        }

        static string FindFolder(TemporaryFolder desktop, params string[] contents)
        {
            var finder = new MovedFolderFinder(@"C:\Desktop\Holidays", contents, minimumMatch: .6);
            finder.LookInside(desktop.Path, includeItself: false);
            return finder.Find(5000, () => false);
        }

        /// <summary>Changes one bit in the index: .NET cannot create zips with a password.</summary>
        static void MarkLastEntryAsEncrypted(string zipPath)
        {
            var bytes = File.ReadAllBytes(zipPath);
            byte[] entrySignature = { 0x50, 0x4b, 0x01, 0x02 };
            int lastEntry = bytes.AsSpan().LastIndexOf(entrySignature);
            bytes[lastEntry + 8] |= 1;
            File.WriteAllBytes(zipPath, bytes);
        }
    }
}
