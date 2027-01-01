using System;
using System.Collections.Generic;
using System.Linq;
using Xunit;

namespace PhysicsDesktop.Tests
{
    public class BackupTests
    {
        static readonly DateTime Now = new DateTime(2026, 1, 31, 18, 5, 0);

        [Theory]
        [InlineData(false, "2026-01-31 18-05-00.json")]
        [InlineData(true, "2026-01-31 18-05-00 antes.json")]
        public void The_name_of_a_backup_can_be_written_and_read_back(bool isBeforeChange, string expectedName)
        {
            var name = BackupFile.NameFor(Now, isBeforeChange);
            var backup = BackupFile.FromPath(name);
            Assert.Equal(expectedName, name);
            Assert.Equal(Now, backup.Date);
            Assert.Equal(isBeforeChange, backup.IsBeforeChange);
        }

        [Fact]
        public void Files_with_other_names_are_not_backups()
        {
            Assert.Null(BackupFile.FromPath("my own copy.json"));
        }

        [Fact]
        public void The_last_seven_daily_backups_are_kept()
        {
            var backups = BackupRotation.NewestFirst(CreateBackups(count: 9, isBeforeChange: false));
            var deleted = BackupRotation.ToDelete(backups, isBeforeChange: false).Select(b => b.Date);
            Assert.Equal(new[] { Now.AddDays(-7), Now.AddDays(-8) }, deleted);
        }

        [Fact]
        public void Backups_made_before_a_change_are_counted_apart()
        {
            var backups = CreateBackups(count: 7, isBeforeChange: false).Concat(CreateBackups(count: 6, isBeforeChange: true));
            var newestFirst = BackupRotation.NewestFirst(backups);
            Assert.Empty(BackupRotation.ToDelete(newestFirst, isBeforeChange: false));
            Assert.Single(BackupRotation.ToDelete(newestFirst, isBeforeChange: true));
        }

        [Fact]
        public void A_daily_backup_is_due_after_twenty_hours()
        {
            Assert.True(BackupRotation.IsDailyDue(null, Now));
            Assert.False(BackupRotation.IsDailyDue(new BackupFile { Date = Now.AddHours(-19) }, Now));
            Assert.True(BackupRotation.IsDailyDue(new BackupFile { Date = Now.AddHours(-21) }, Now));
        }

        /// <summary>One for each day, going back from now, and from oldest to newest.</summary>
        static IEnumerable<BackupFile> CreateBackups(int count, bool isBeforeChange)
        {
            return Enumerable.Range(0, count).Reverse()
                .Select(days => new BackupFile { Date = Now.AddDays(-days), IsBeforeChange = isBeforeChange });
        }
    }
}
