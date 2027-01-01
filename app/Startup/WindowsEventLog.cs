using System;
using System.Diagnostics;

namespace PhysicsDesktop
{
    /// <summary>Reads what Windows wrote down about our crashes, because it says which file failed.</summary>
    static class WindowsEventLog
    {
        const int MaxCopied = 6;
        const int MaxRead = 400;
        const int MaxMessageLength = 1500;

        /// <summary>Copies to our log the crashes since the given moment, from newest to oldest.</summary>
        public static void CopyCrashesToLog(DateTime since)
        {
            try
            {
                using (var eventLog = new EventLog("Application"))
                {
                    CopyCrashes(eventLog.Entries, since.AddSeconds(-2));
                }
            }
            catch (Exception ex)
            {
                Log.Write("sin acceso a los sucesos de Windows: " + ex.Message);
            }
        }

        static void CopyCrashes(EventLogEntryCollection entries, DateTime since)
        {
            int copied = 0;
            int oldest = Math.Max(0, entries.Count - MaxRead);
            for (int i = entries.Count - 1; i >= oldest && copied < MaxCopied; i--)
            {
                var entry = entries[i];
                if (entry.TimeGenerated < since)
                {
                    break;
                }
                if (!IsOurCrash(entry))
                {
                    continue;
                }
                copied++;
                Log.Write("Windows apuntó (" + entry.Source + "): " + Shorten(entry.Message));
            }
        }

        static bool IsOurCrash(EventLogEntry entry)
        {
            return (entry.Source == "Application Error" || entry.Source == ".NET Runtime")
                && entry.Message.IndexOf(AppInfo.Id, StringComparison.OrdinalIgnoreCase) >= 0;
        }

        static string Shorten(string message)
        {
            return message.Length > MaxMessageLength ? message.Substring(0, MaxMessageLength) : message;
        }
    }
}
