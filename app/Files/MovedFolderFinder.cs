using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;

namespace PhysicsDesktop
{
    /// <summary>Finds a folder that was moved or renamed, by comparing what it had inside with what other folders have.</summary>
    sealed class MovedFolderFinder
    {
        /// <summary>Among folders that share just as many names, the one that is called the same wins.</summary>
        const double SameNameBonus = .01;

        const FileAttributes HiddenOrSystem = FileAttributes.Hidden | FileAttributes.System;

        readonly HashSet<string> knownContents;
        readonly string folderName;
        readonly double minimumMatch;
        readonly Queue<Candidate> pending = new Queue<Candidate>();
        readonly HashSet<string> visited = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        readonly Stopwatch elapsed = Stopwatch.StartNew();
        string best;
        double bestScore;
        int sameNameCount;

        /// <param name="oldPath">Where the folder was.</param>
        /// <param name="contents">Names of what it had inside. Without them, only a folder with the same name is valid, and only if there is just one.</param>
        /// <param name="minimumMatch">Part of those names that must be there, from 0 to 1.</param>
        public MovedFolderFinder(string oldPath, string[] contents, double minimumMatch)
        {
            var path = oldPath.TrimEnd('\\', '/');
            folderName = path.Substring(path.LastIndexOfAny(new[] { '\\', '/' }) + 1);
            knownContents = new HashSet<string>(contents, StringComparer.OrdinalIgnoreCase);
            this.minimumMatch = minimumMatch;
        }

        /// <summary>Looks at the folder itself and at everything inside it.</summary>
        public void LookInside(string folder, bool includeItself)
        {
            pending.Enqueue(new Candidate { Path = folder, CanBeTheOne = includeItself, LooksDeeper = true });
        }

        /// <summary>Looks at the folders that are next to this one, but not inside them.</summary>
        public void LookBeside(string folder)
        {
            try
            {
                foreach (var sibling in new DirectoryInfo(folder).Parent.EnumerateDirectories())
                {
                    pending.Enqueue(new Candidate { Path = sibling.FullName, CanBeTheOne = true, LooksDeeper = false });
                }
            }
            catch (Exception)
            {
                // It has no parent folder, or there is no permission
            }
        }

        /// <summary>The path of the folder that shares the most names, or null if none is similar enough.</summary>
        public string Find(int maxMs, Func<bool> shouldStop)
        {
            while (pending.Count > 0 && elapsed.ElapsedMilliseconds < maxMs && !shouldStop())
            {
                var candidate = pending.Dequeue();
                if (!visited.Add(candidate.Path + (candidate.LooksDeeper ? "|" : "")))
                {
                    continue;
                }
                if (TryCountMatches(candidate, out int matches) && candidate.CanBeTheOne)
                {
                    Compare(candidate.Path, matches);
                }
            }
            bool isAmbiguous = knownContents.Count == 0 && sameNameCount != 1;
            return isAmbiguous ? null : best;
        }

        bool TryCountMatches(Candidate candidate, out int matches)
        {
            matches = 0;
            try
            {
                foreach (var item in new DirectoryInfo(candidate.Path).EnumerateFileSystemInfos())
                {
                    if (knownContents.Contains(item.Name))
                    {
                        matches++;
                    }
                    if (candidate.LooksDeeper && IsVisibleRealFolder(item.Attributes))
                    {
                        pending.Enqueue(new Candidate { Path = item.FullName, CanBeTheOne = true, LooksDeeper = true });
                    }
                }
                return true;
            }
            catch (Exception)
            {
                return false;
            }
        }

        void Compare(string path, int matches)
        {
            bool hasSameName = Path.GetFileName(path).Equals(folderName, StringComparison.OrdinalIgnoreCase);
            if (knownContents.Count == 0)
            {
                if (hasSameName)
                {
                    sameNameCount++;
                    best = path;
                }
                return;
            }
            double match = (double)matches / knownContents.Count;
            double score = match + (hasSameName ? SameNameBonus : 0);
            if (match >= minimumMatch && score > bestScore)
            {
                bestScore = score;
                best = path;
            }
        }

        static bool IsVisibleRealFolder(FileAttributes attributes)
        {
            return (attributes & FileAttributes.Directory) != 0
                && (attributes & (HiddenOrSystem | FileAttributes.ReparsePoint)) == 0;
        }

        /// <summary>A folder still to be looked at.</summary>
        sealed class Candidate
        {
            public string Path;

            /// <summary>False if it is only a starting point, such as the desktop itself.</summary>
            public bool CanBeTheOne;

            public bool LooksDeeper;
        }
    }
}
