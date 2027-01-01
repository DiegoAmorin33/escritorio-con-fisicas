using System;
using System.Globalization;

namespace PhysicsDesktop
{
    /// <summary>A saved copy of the desktop layout. Its date is in the file name: "2026-01-31 18-05-00.json".</summary>
    sealed class BackupFile
    {
        const string DateFormat = "yyyy-MM-dd HH-mm-ss";
        const string BeforeChangeSuffix = " antes";

        public string Path;
        public DateTime Date;

        /// <summary>True if it was made just before a reset or a restore, and not as the daily copy.</summary>
        public bool IsBeforeChange;

        public static string NameFor(DateTime date, bool isBeforeChange)
        {
            return date.ToString(DateFormat, CultureInfo.InvariantCulture) + (isBeforeChange ? BeforeChangeSuffix : "") + ".json";
        }

        /// <summary>Null if the name does not follow the pattern: then the file is not ours and is left alone.</summary>
        public static BackupFile FromPath(string path)
        {
            var name = System.IO.Path.GetFileNameWithoutExtension(path);
            bool isBeforeChange = name.EndsWith(BeforeChangeSuffix);
            if (isBeforeChange)
            {
                name = name.Substring(0, name.Length - BeforeChangeSuffix.Length);
            }
            if (!DateTime.TryParseExact(name, DateFormat, CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            {
                return null;
            }
            return new BackupFile { Path = path, Date = date, IsBeforeChange = isBeforeChange };
        }
    }
}
