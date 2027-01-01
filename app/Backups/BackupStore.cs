using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using static PhysicsDesktop.Translations;

namespace PhysicsDesktop
{
    /// <summary>Backups of the saved layout, as files in the "copias" folder. Nothing here throws: a backup never stops the program.</summary>
    static class BackupStore
    {
        static readonly string Folder = Path.Combine(AppPaths.DataFolder, "copias");
        static readonly string VersionFile = Path.Combine(Folder, "version.txt");
        static readonly object saveLock = new object();

        /// <summary>True if today's backup is missing or, when opening, if this version has not made any yet.</summary>
        public static bool IsDue(bool isOpening)
        {
            try
            {
                if (isOpening && (!File.Exists(VersionFile) || File.ReadAllText(VersionFile) != AppInfo.Version))
                {
                    return true;
                }
                return BackupRotation.IsDailyDue(BackupRotation.Latest(ReadAll(), false), DateTime.Now);
            }
            catch (Exception)
            {
                return false;
            }
        }

        /// <summary>Saves a backup, unless it is the same as the latest one, and deletes the ones left over.</summary>
        public static void Save(string content, bool isBeforeChange)
        {
            if (string.IsNullOrEmpty(content))
            {
                return;
            }
            lock (saveLock)
            {
                try
                {
                    Directory.CreateDirectory(Folder);
                    if (!IsSameAs(BackupRotation.Latest(ReadAll(), isBeforeChange), content))
                    {
                        WriteComplete(Path.Combine(Folder, BackupFile.NameFor(DateTime.Now, isBeforeChange)), content);
                    }
                    if (!isBeforeChange)
                    {
                        File.WriteAllText(VersionFile, AppInfo.Version);
                    }
                    foreach (var backup in BackupRotation.ToDelete(ReadAll(), isBeforeChange))
                    {
                        File.Delete(backup.Path);
                    }
                }
                catch (Exception ex)
                {
                    Log.Write("copia: " + ex.Message);
                }
            }
        }

        /// <summary>The backups as the page expects them: "id" to ask for one and "texto" to show it.</summary>
        public static object[] ListForPage()
        {
            try
            {
                var culture = Culture;
                return ReadAll().Select(backup => (object)new
                {
                    id = Path.GetFileName(backup.Path),
                    texto = backup.Date.ToString("d MMM, HH:mm", culture) + (backup.IsBeforeChange ? T(" (antes de un cambio)") : "")
                }).ToArray();
            }
            catch (Exception)
            {
                return new object[0];
            }
        }

        /// <summary>Null if it cannot be read. The id is looked up in the list, so no file outside the folder can be asked for.</summary>
        public static string Read(string id)
        {
            try
            {
                var backup = ReadAll().FirstOrDefault(b => Path.GetFileName(b.Path) == id);
                return backup == null ? null : File.ReadAllText(backup.Path);
            }
            catch (Exception)
            {
                return null;
            }
        }

        static List<BackupFile> ReadAll()
        {
            if (!Directory.Exists(Folder))
            {
                return new List<BackupFile>();
            }
            return BackupRotation.NewestFirst(Directory.GetFiles(Folder, "*.json").Select(BackupFile.FromPath).Where(b => b != null));
        }

        /// <summary>Compares the size first, to avoid reading the file most of the times.</summary>
        static bool IsSameAs(BackupFile backup, string content)
        {
            return backup != null
                && new FileInfo(backup.Path).Length == Encoding.UTF8.GetByteCount(content)
                && File.ReadAllText(backup.Path) == content;
        }

        /// <summary>Uses another name until it is complete, so that a power cut never leaves half a backup.</summary>
        static void WriteComplete(string path, string content)
        {
            var temporary = path + ".tmp";
            File.WriteAllText(temporary, content);
            if (File.Exists(path))
            {
                File.Delete(path);
            }
            File.Move(temporary, path);
        }
    }
}
