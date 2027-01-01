using System;
using System.Collections.Concurrent;
using System.Threading;

namespace PhysicsDesktop
{
    /// <summary>
    /// One thread that does slow readings one after another, so that the window never freezes.
    /// It is STA (single-threaded apartment) because the Windows functions that give icons need it.
    /// </summary>
    sealed class BackgroundQueue
    {
        readonly BlockingCollection<Action> pending = new BlockingCollection<Action>();
        Thread thread;

        /// <summary>The thread is not created until there is something to do.</summary>
        public void Add(Action work)
        {
            if (thread == null)
            {
                thread = new Thread(RunPending) { IsBackground = true };
                thread.SetApartmentState(ApartmentState.STA);
                thread.Start();
            }
            pending.Add(work);
        }

        public void Finish()
        {
            pending.CompleteAdding();
        }

        void RunPending()
        {
            foreach (var work in pending.GetConsumingEnumerable())
            {
                try
                {
                    work();
                }
                catch (Exception)
                {
                    // The window closed while reading
                }
            }
        }
    }
}
