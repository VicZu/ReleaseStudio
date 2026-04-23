"""License file text generation per license tier / SPDX identifier."""

_QBOT_COMMERCIAL = """\
QBOT Commercial License — Version 1.0
======================================

Copyright (c) {year} QBOT Technologies. All rights reserved.

GRANT OF LICENSE
This dataset is licensed to the recipient ("Licensee") under the following
terms. By accessing, downloading, or using this dataset you agree to these
terms.

1. PERMITTED USES
   Licensee may use, copy, and modify the dataset solely for Licensee's
   internal commercial purposes, including training, validation, and
   evaluation of machine-learning models.

2. RESTRICTIONS
   a. Redistribution of the dataset, in whole or in part, is not permitted
      without prior written consent from QBOT Technologies.
   b. Licensee may not sublicense, sell, or otherwise transfer the dataset
      to any third party.
   c. Derivative datasets created from this dataset may not be published or
      distributed without prior written consent.

3. ATTRIBUTION
   Any publication or product that makes material use of this dataset must
   acknowledge QBOT Technologies as the data provider.

4. NO WARRANTY
   This dataset is provided "as is" without warranty of any kind, express
   or implied, including but not limited to the warranties of
   merchantability, fitness for a particular purpose, or non-infringement.

5. LIMITATION OF LIABILITY
   In no event shall QBOT Technologies be liable for any direct, indirect,
   incidental, special, or consequential damages arising out of the use of
   this dataset.

For licensing inquiries: licensing@qbot.ai
"""

_QBOT_RESEARCH = """\
QBOT Research License — Version 1.0
=====================================

Copyright (c) {year} QBOT Technologies. All rights reserved.

GRANT OF LICENSE
This dataset is made available for academic and research purposes under the
following terms.

1. PERMITTED USES
   a. Research, academic study, and non-commercial experimentation.
   b. Publication of results that reference this dataset with attribution.

2. RESTRICTIONS
   a. Commercial use of this dataset or derivatives is not permitted without
      a separate commercial license from QBOT Technologies.
   b. Redistribution requires attribution and must use an identical or
      compatible license.
   c. Derivative datasets must be shared under the same license terms
      (share-alike).

3. ATTRIBUTION
   Any publication using this dataset must cite:
     QBOT Technologies, dataset name and version, year.

4. NO WARRANTY
   This dataset is provided "as is" without warranty of any kind.

For research licensing inquiries: research@qbot.ai
"""

_CC_BY_SA_4 = """\
Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)
=========================================================================

You are free to:
  Share — copy and redistribute the material in any medium or format.
  Adapt — remix, transform, and build upon the material for any purpose,
          even commercially.

Under the following terms:
  Attribution — You must give appropriate credit, provide a link to the
                license, and indicate if changes were made.
  ShareAlike  — If you remix, transform, or build upon the material, you
                must distribute your contributions under the same license.

Full license text: https://creativecommons.org/licenses/by-sa/4.0/legalcode
"""

_UNKNOWN = """\
License: {spdx}

Refer to the manifest.json for license tier and applicable terms.
Contact the distributor for a full copy of the license agreement.
"""


def get_license_text(license_tier: str, license_spdx: str, year: int = 2026) -> str:
    """Return the full LICENSE file text for the given tier / SPDX code."""
    tier = (license_tier or "").lower()
    spdx = (license_spdx or "").upper()

    if tier == "commercial" or "QBOT-COMMERCIAL" in spdx:
        return _QBOT_COMMERCIAL.format(year=year)
    if tier == "research" or "QBOT-RESEARCH" in spdx:
        return _QBOT_RESEARCH.format(year=year)
    if tier == "open" or "CC-BY-SA" in spdx:
        return _CC_BY_SA_4
    return _UNKNOWN.format(spdx=license_spdx or "UNKNOWN")
