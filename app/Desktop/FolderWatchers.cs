using System;
using System.ComponentModel;
using System.IO;

namespace PhysicsDesktop
{
    /// <summary>Creates the objects with which Windows tells us that something changed in a folder.</summary>
    static class FolderWatchers
    {
        /// <summary>Tells when something is created, deleted or renamed.</summary>
        /// <param name="window">The notices arrive in the thread of this window.</param>
        public static FileSystemWatcher ForNames(string folder, ISynchronizeInvoke window, Action onChange)
        {
            var watcher = new FileSystemWatcher(folder)
            {
                NotifyFilter = NotifyFilters.FileName | NotifyFilters.DirectoryName,
                SynchronizingObject = window
            };
            watcher.Created += (s, e) => onChange();
            watcher.Deleted += (s, e) => onChange();
            watcher.Renamed += (s, e) => onChange();
            watcher.EnableRaisingEvents = true;
            return watcher;
        }

        /// <summary>Tells when something changes inside, for example its icon.</summary>
        public static FileSystemWatcher ForAppearance(string folder, ISynchronizeInvoke window, Action onChange)
        {
            var watcher = new FileSystemWatcher(folder)
            {
                NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.Attributes,
                SynchronizingObject = window
            };
            watcher.Changed += (s, e) => onChange();
            watcher.EnableRaisingEvents = true;
            return watcher;
        }
    }
}
