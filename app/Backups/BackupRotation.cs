using System;
using System.Collections.Generic;
using System.Linq;

namespace PhysicsDesktop
{
    /// <summary>Rules about which backups are kept: the last seven daily ones and, apart, the last five made before a change.</summary>
    static class BackupRotation
    {
        const int DailyKept = 7;
        const int BeforeChangeKept = 5;
        const int HoursBetweenDaily = 20;

        public static List<BackupFile> NewestFirst(IEnumerable<BackupFile> backups)
        {
            return backups.OrderByDescending(b => b.Date).ToList();
        }

        public static BackupFile Latest(IEnumerable<BackupFile> newestFirst, bool isBeforeChange)
        {
            return newestFirst.FirstOrDefault(b => b.IsBeforeChange == isBeforeChange);
        }

        /// <summary>The ones left over, looking only at one of the two kinds.</summary>
        public static IEnumerable<BackupFile> ToDelete(IEnumerable<BackupFile> newestFirst, bool isBeforeChange)
        {
            return newestFirst
                .Where(b => b.IsBeforeChange == isBeforeChange)
                .Skip(isBeforeChange ? BeforeChangeKept : DailyKept);
        }

        /// <summary>The difference has no sign on purpose: a backup from the future means that the clock was changed.</summary>
        public static bool IsDailyDue(BackupFile latestDaily, DateTime now)
        {
            return latestDaily == null || Math.Abs((now - latestDaily.Date).TotalHours) > HoursBetweenDaily;
        }
    }
}
