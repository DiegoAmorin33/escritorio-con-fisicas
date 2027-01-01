namespace PhysicsDesktop
{
    /// <summary>How much of the desktop is covered by other windows. The page receives it as a number, and saves work when it cannot be seen.</summary>
    enum CoverageLevel
    {
        /// <summary>Nothing on top, or the user is using this desktop.</summary>
        None = 0,

        Partial = 1,
        Full = 2
    }
}
