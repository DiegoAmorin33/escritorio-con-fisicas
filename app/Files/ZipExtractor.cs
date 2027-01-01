using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Extracts .zip files, without trusting what they say about themselves.</summary>
    static class ZipExtractor
    {
        const int ProgressIntervalMs = 120;

        public static void Extract(string zipPath, string folder, Action<double> reportProgress)
        {
            if (ZipEncryption.IsEncrypted(zipPath))
            {
                throw new ExtractionException("tiene contraseña. Ábrelo con tu programa de siempre");
            }
            using (var zip = ZipFile.OpenRead(zipPath))
            {
                long totalBytes = zip.Entries.Sum(e => e.Length);
                if (totalBytes > new DriveInfo(Path.GetPathRoot(folder)).AvailableFreeSpace)
                {
                    throw new IOException(T("no hay sitio suficiente en el disco"));
                }
                var progress = new ProgressMeter(totalBytes, reportProgress);
                foreach (var entry in zip.Entries)
                {
                    ExtractEntry(entry, folder, progress);
                }
            }
        }

        static void ExtractEntry(ZipArchiveEntry entry, string folder, ProgressMeter progress)
        {
            var path = Path.GetFullPath(Path.Combine(folder, entry.FullName.Replace('/', '\\')));
            if (!path.StartsWith(folder + "\\", StringComparison.OrdinalIgnoreCase))
            {
                throw new ExtractionException("intenta escribir fuera de su carpeta");
            }
            if (entry.FullName.EndsWith("/") || entry.FullName.EndsWith("\\"))
            {
                Directory.CreateDirectory(path);
                return;
            }
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            using (var source = entry.Open())
            using (var target = new FileStream(path, FileMode.CreateNew))
            {
                Copy(source, target, progress);
            }
            TrySetDate(path, entry.LastWriteTime.DateTime);
        }

        static void Copy(Stream source, Stream target, ProgressMeter progress)
        {
            var buffer = new byte[131072];
            int count;
            while ((count = source.Read(buffer, 0, buffer.Length)) > 0)
            {
                target.Write(buffer, 0, count);
                progress.Add(count);
            }
        }

        static void TrySetDate(string path, DateTime date)
        {
            try
            {
                File.SetLastWriteTime(path, date);
            }
            catch (Exception)
            {
                // A strange date inside the zip
            }
        }

        /// <summary>Counts the bytes written and reports them every so often.</summary>
        sealed class ProgressMeter
        {
            readonly long totalBytes;
            readonly Action<double> report;
            readonly Stopwatch sinceReport = Stopwatch.StartNew();
            long writtenBytes;

            public ProgressMeter(long totalBytes, Action<double> report)
            {
                this.totalBytes = totalBytes;
                this.report = report;
            }

            /// <summary>Stops a file made to fill up the disk, which holds much more than it declares.</summary>
            public void Add(int bytes)
            {
                writtenBytes += bytes;
                if (writtenBytes > totalBytes)
                {
                    throw new ExtractionException("ocupa más de lo que dice");
                }
                if (sinceReport.ElapsedMilliseconds > ProgressIntervalMs)
                {
                    report((double)writtenBytes / totalBytes);
                    sinceReport.Restart();
                }
            }
        }
    }
}
