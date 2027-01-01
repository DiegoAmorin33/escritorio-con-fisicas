namespace PhysicsDesktop
{
    /// <summary>What happened when extracting a compressed file.</summary>
    sealed class ExtractionResult
    {
        /// <summary>Reason to show the user, or null if it went well.</summary>
        public string Error;

        /// <summary>The new folder, or null if it failed.</summary>
        public string Folder;

        public int FileCount;
    }
}
