using System.Threading;

namespace PhysicsDesktop
{
    /// <summary>
    /// Ways of starting the desktop, from complete to simplest. Each one also leaves out what the previous ones do,
    /// because on some computers one of those things stops the program from starting.
    /// </summary>
    static class StartupMode
    {
        /// <summary>Names for the log. The position is the mode number.</summary>
        public static readonly string[] Names =
        {
            "normal",
            "sin vigilar cambios de aspecto",
            "ventana sencilla",
            "sin tarjeta gráfica",
            "navegador limpio"
        };

        public static int Current;

        public static bool WatchesAppearance
        {
            get { return Current == 0; }
        }

        /// <summary>An opaque window with the browser in a normal panel.</summary>
        public static bool UsesSimpleWindow
        {
            get { return Current >= 2; }
        }

        public static bool AvoidsGraphicsCard
        {
            get { return Current >= 3; }
        }

        /// <summary>Uses an empty browser profile, in case the usual one is damaged.</summary>
        public static bool UsesCleanProfile
        {
            get { return Current >= 4; }
        }

        /// <summary>Signal with which the desktop tells the launcher that it is up and running.</summary>
        public static EventWaitHandle CreateRunningSignal()
        {
            return new EventWaitHandle(false, EventResetMode.ManualReset, "EscritorioFisico-en-marcha");
        }
    }
}
