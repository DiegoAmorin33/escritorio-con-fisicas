using System;
using System.IO;
using System.Linq;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Extracts a compressed file into a new folder next to it. The compressed file itself is not touched.</summary>
    static class ArchiveExtractor
    {
        static readonly string[] Extensions = { ".zip", ".rar", ".7z" };

        public static bool CanExtract(string path)
        {
            return Extensions.Contains(Path.GetExtension(path).ToLowerInvariant());
        }

        /// <summary>
        /// Everything is prepared in a hidden folder, which only gets its final name once it is complete:
        /// if something fails, the user never sees half a folder.
        /// </summary>
        /// <param name="reportProgress">Receives numbers from 0 to 1, or -1 if the progress is not known.</param>
        public static ExtractionResult Extract(string archivePath, Action<double> reportProgress)
        {
            var result = new ExtractionResult();
            string workFolder = null;
            try
            {
                var targetFolder = ChooseTargetFolder(archivePath);
                workFolder = Path.Combine(targetFolder, "~" + Guid.NewGuid().ToString("N").Substring(0, 12));
                Directory.CreateDirectory(workFolder);
                File.SetAttributes(workFolder, FileAttributes.Directory | FileAttributes.Hidden);
                ExtractInto(workFolder, archivePath, reportProgress);

                var files = Directory.GetFiles(workFolder, "*", SearchOption.AllDirectories);
                result.FileCount = files.Length;
                if (files.Length == 0)
                {
                    throw new ExtractionException("está vacío");
                }
                InternetMark.Copy(archivePath, files);
                result.Folder = Publish(workFolder, PathCheck.FirstFree(targetFolder, FolderNameFor(archivePath), ""));
            }
            catch (Exception ex)
            {
                TryDelete(workFolder);
                result.Error = Explain(ex, Path.GetFileName(archivePath));
            }
            return result;
        }

        /// <summary>Beside the file, except on the desktop shared by all users, where Windows would ask for permission.</summary>
        static string ChooseTargetFolder(string archivePath)
        {
            var folder = Path.GetDirectoryName(archivePath);
            bool isShared = string.Equals(folder, DesktopFolders.Shared, StringComparison.OrdinalIgnoreCase);
            return isShared ? DesktopFolders.Own : folder;
        }

        static string FolderNameFor(string archivePath)
        {
            var name = Path.GetFileNameWithoutExtension(archivePath).TrimEnd(' ', '.');
            return name == "" ? T("Descomprimido") : name;
        }

        static void ExtractInto(string workFolder, string archivePath, Action<double> reportProgress)
        {
            if (Path.GetExtension(archivePath).Equals(".zip", StringComparison.OrdinalIgnoreCase))
            {
                ZipExtractor.Extract(archivePath, workFolder, reportProgress);
            }
            else
            {
                reportProgress(-1);
                TarExtractor.Extract(archivePath, workFolder);
            }
        }

        /// <summary>Gives the finished folder its name. If it only holds another folder, that one is used, to avoid a folder inside a folder.</summary>
        static string Publish(string workFolder, string finalPath)
        {
            var items = Directory.GetFileSystemEntries(workFolder);
            if (items.Length == 1 && Directory.Exists(items[0]))
            {
                Directory.Move(items[0], finalPath);
                Directory.Delete(workFolder);
                return finalPath;
            }
            File.SetAttributes(workFolder, FileAttributes.Directory); // No longer hidden
            Directory.Move(workFolder, finalPath);
            return finalPath;
        }

        static void TryDelete(string workFolder)
        {
            try
            {
                if (workFolder != null && Directory.Exists(workFolder))
                {
                    Directory.Delete(workFolder, true);
                }
            }
            catch (Exception)
            {
                // It stays hidden
            }
        }

        static string Explain(Exception ex, string archiveName)
        {
            if (ex is UnauthorizedAccessException)
            {
                return T("Windows no deja descomprimir “{0}” en ese sitio", archiveName);
            }
            return T("No se pudo descomprimir “{0}”: {1}", archiveName, ReasonOf(ex));
        }

        static string ReasonOf(Exception ex)
        {
            if (ex is ExtractionException)
            {
                return T(ex.Message);
            }
            bool isBadFile = ex is InvalidDataException || ex is NotSupportedException || ex is ArgumentException;
            return isBadFile ? T("está dañado o usa un formato que no entiendo") : ex.Message;
        }
    }
}
