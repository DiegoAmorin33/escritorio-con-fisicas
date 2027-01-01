using System;

namespace PhysicsDesktop
{
    /// <summary>A compressed file that cannot be extracted, for a reason the user can understand.</summary>
    sealed class ExtractionException : Exception
    {
        /// <param name="spanishReason">Key of the text. It is translated when shown.</param>
        public ExtractionException(string spanishReason) : base(spanishReason)
        {
        }
    }
}
