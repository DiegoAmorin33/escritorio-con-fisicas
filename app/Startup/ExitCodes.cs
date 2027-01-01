namespace PhysicsDesktop
{
    /// <summary>How the desktop process tells the launcher why it ended.</summary>
    static class ExitCodes
    {
        public const int ClosedByUser = 0;
        public const int StartFailed = 3;
        public const int WebViewMissing = 4;
    }
}
