/**
 * Creates the "Page" content model and the "About" page entry in the
 * Firebase emulator workspace, then publishes it.
 *
 * Safe to re-run: the model is updated in place and the existing "about"
 * entry is updated instead of duplicated.
 */
import { loadEnvFile } from "node:process";

try {
  loadEnvFile(".env.local");
} catch {
  // Optional.
}

import { getMember, findWorkspaceBySlug, getEnvironment } from "@/repositories/workspace.repository";
import { findUserByEmail, publicUser } from "@/repositories/user.repository";
import { findContentTypeByApiId } from "@/repositories/content-type.repository";
import { listEntries } from "@/repositories/entry.repository";
import { createContentType, updateContentType } from "@/services/content-type.service";
import { createEntryForContext, updateEntryForContext } from "@/services/entry.service";
import { publishEntry } from "@/services/publishing.service";
import type { ContentField, FieldType, User } from "@/types";
import type { WorkspaceContext } from "@/lib/auth/guard";
import { jsonToRichText } from "./lib/rich-from-json";

function field(
  id: string,
  name: string,
  type: FieldType,
  extra: Partial<ContentField> = {},
): ContentField {
  return { id, name, type, required: false, unique: false, ...extra };
}

const p = (text: string) => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
const h2 = (text: string) => ({
  type: "heading",
  attrs: { level: 2 },
  content: [{ type: "text", text }],
});
const h3 = (text: string) => ({
  type: "heading",
  attrs: { level: 3 },
  content: [{ type: "text", text }],
});
const doc = (...content: object[]) => ({ type: "doc", content });

const overviewBody = doc(
  p(
    "The Surgical Oncology Department at the Cancer Institute (WIA), Chennai, is a pioneer in the field of surgical oncology in India. With a legacy of excellence spanning more than seven decades, the department has been at the forefront of advancing surgical care for people with cancer.",
  ),
  p(
    "Our team of highly skilled surgical oncologists, supported by modern operating theatres, imaging and critical care, provides comprehensive surgical care across tumour types. We are committed to the highest standards of clinical care delivered with compassion, dignity and respect.",
  ),
  h2("A legacy of surgical excellence"),
  p(
    "From early diagnosis and accurate staging to complex tumour resection and reconstruction, the department offers a full spectrum of surgical services. Our surgeons work closely with medical oncologists, radiation oncologists, pathologists, radiologists and supportive care teams to create a plan around each patient.",
  ),
  h2("A multidisciplinary approach"),
  p(
    "Every patient is discussed in a multidisciplinary tumour board where the appropriate sequence of surgery, systemic therapy and radiation is agreed. This approach helps avoid unnecessary procedures, plan reconstruction early and support recovery.",
  ),
  {
    type: "bulletList",
    content: [
      "Advanced open, laparoscopic and robotic surgical techniques",
      "Oncoplastic and reconstructive surgery planned with the resection",
      "Enhanced recovery protocols and dedicated surgical intensive care",
      "Long-term follow-up, rehabilitation and survivorship support",
    ].map((text) => ({ type: "listItem", content: [p(text)] })),
  },
  h3("Research and teaching"),
  p(
    "The department is actively involved in clinical research, surgical training and multidisciplinary education. Our consultants teach and mentor the next generation of surgical oncologists and participate in institutional and collaborative studies.",
  ),
);

const quote = {
  text: "We believe that every patient deserves the best possible chance at life. Our approach combines surgical expertise with compassionate care to ensure the best outcomes.",
  author: "Dr. Anand Krishnamurthy",
  role: "HOD & Senior Consultant, Department of Surgical Oncology",
  image: "",
};

const conditions = [
  {
    name: "Breast cancer",
    icon: "breast",
    description:
      "Comprehensive surgical care for benign and malignant breast disease, including breast-conserving surgery, mastectomy and oncoplastic reconstruction.",
  },
  {
    name: "Thyroid cancer",
    icon: "thyroid",
    description:
      "Evaluation and surgery for thyroid nodules and thyroid cancers, including minimally invasive and nerve-preserving techniques.",
  },
  {
    name: "Gastrointestinal cancer",
    icon: "gastro",
    description:
      "Surgery for oesophageal, gastric, colorectal, pancreatic and hepatobiliary cancers, including minimally invasive resections.",
  },
  {
    name: "Head and neck cancer",
    icon: "head-neck",
    description:
      "Resection and reconstruction for oral, laryngeal, pharyngeal and salivary gland cancers, with functional and aesthetic rehabilitation.",
  },
  {
    name: "Gynaecologic cancer",
    icon: "gyn",
    description:
      "Surgical management of ovarian, uterine, cervical and vulvar cancers, including cytoreductive surgery where indicated.",
  },
  {
    name: "Genitourinary cancer",
    icon: "gu",
    description:
      "Care for kidney, bladder, prostate, testicular and penile cancers using open, laparoscopic and robotic approaches.",
  },
  {
    name: "Thoracic cancer",
    icon: "thoracic",
    description:
      "Surgery for lung, pleural and mediastinal tumours, including video-assisted and robotic thoracic procedures.",
  },
  {
    name: "Skin cancer",
    icon: "skin",
    description:
      "Wide local excision, sentinel lymph node biopsy and reconstruction for melanoma and non-melanoma skin cancers.",
  },
];

const treatments = [
  {
    title: "Advanced precision surgery",
    description:
      "We combine high-resolution imaging, intra-operative navigation and frozen-section pathology to remove tumours precisely while preserving healthy tissue and function.",
    points: [
      "Image-guided resection planning",
      "Nerve and vessel-preserving techniques",
      "Frozen-section margin assessment",
      "Enhanced recovery after surgery",
    ],
  },
  {
    title: "Plastic & reconstructive surgery",
    description:
      "Our reconstructive surgeons restore form and function after cancer surgery using oncoplastic techniques, microvascular free flaps and implant-based reconstruction.",
    points: [
      "Immediate and delayed breast reconstruction",
      "Head and neck reconstruction",
      "Microvascular free tissue transfer",
      "Scar and functional rehabilitation",
    ],
  },
  {
    title: "Nanoknife (irreversible electroporation)",
    description:
      "For selected locally advanced tumours near vital structures, irreversible electroporation offers a non-thermal ablative option that spares large blood vessels and bile ducts.",
    points: [
      "Non-thermal tumour ablation",
      "Suitable for selected pancreatic and liver tumours",
      "Performed under image guidance",
      "Discussed in multidisciplinary tumour board",
    ],
  },
];

const treatmentOptions = [
  {
    name: "Breast-conserving surgery",
    category: "Breast",
    description:
      "Removal of the tumour with a margin of surrounding healthy tissue while preserving most of the breast. Suitable for selected early-stage breast cancers, usually followed by radiation therapy.",
  },
  {
    name: "Mastectomy",
    category: "Breast",
    description:
      "Removal of the entire breast, with or without immediate reconstruction, for larger, multifocal or centrally located tumours.",
  },
  {
    name: "Sentinel lymph node biopsy",
    category: "Breast",
    description:
      "A minimally invasive procedure using dye and/or a radiotracer to identify the first draining lymph nodes and determine whether cancer has spread.",
  },
  {
    name: "Axillary dissection",
    category: "Breast",
    description:
      "Removal of axillary lymph nodes when cancer has spread, with careful nerve preservation and a rehabilitation plan to protect arm function.",
  },
];

const prevention = {
  intro:
    "Around 30–40% of cancers can be prevented through healthy lifestyle choices and regular screening. Small, consistent changes make a meaningful difference.",
  habits: [
    "Avoid tobacco in every form",
    "Limit alcohol",
    "Maintain a healthy weight",
    "Eat a balanced, fibre-rich diet",
    "Stay physically active",
    "Protect your skin from the sun",
    "Get vaccinated against HPV and hepatitis B",
    "Know your family history",
    "Go for age-appropriate screening",
  ],
  earlySignsIntro:
    "Recognising warning signs early can lead to timely diagnosis and better outcomes. Consult a specialist if any of these changes persist.",
  earlySigns: [
    {
      title: "Breast cancer",
      signs: ["A new lump or thickening", "Nipple discharge or retraction", "Skin dimpling or redness"],
    },
    {
      title: "Cervical cancer",
      signs: ["Bleeding between periods or after menopause", "Unusual discharge", "Pelvic pain"],
    },
    {
      title: "Colorectal cancer",
      signs: ["A change in bowel habits", "Blood in the stool", "Unexplained weight loss"],
    },
    {
      title: "Lung cancer",
      signs: ["A persistent cough", "Breathlessness", "Coughing up blood"],
    },
    {
      title: "Oral cancer",
      signs: ["A non-healing ulcer", "A white or red patch", "Difficulty opening the mouth"],
    },
    {
      title: "Prostate cancer",
      signs: ["Difficulty passing urine", "Blood in urine", "Pelvic or back pain"],
    },
    {
      title: "Skin cancer",
      signs: ["A changing mole", "A non-healing sore", "A new growth"],
    },
  ],
};

const warningSigns = [
  "A lump or mass anywhere in the body",
  "Unexplained weight loss",
  "Persistent fatigue",
  "A change in bowel or bladder habits",
  "A sore that does not heal",
  "Unusual bleeding or discharge",
  "A persistent cough or hoarseness",
  "Difficulty swallowing",
  "A change in a mole or wart",
  "Persistent pain",
];

const facilities = [
  { name: "Modular operation theatres", description: "Laminar-flow theatres with advanced anaesthesia and surgical equipment." },
  { name: "Robotic surgery", description: "Robot-assisted platforms for selected urological, gastrointestinal and thoracic procedures." },
  { name: "Linear accelerator", description: "Precision radiation therapy delivered as part of multidisciplinary treatment." },
  { name: "Mammography", description: "Digital breast imaging for screening, diagnosis and treatment planning." },
  { name: "Digital X-ray", description: "High-resolution radiography for rapid clinical assessment." },
  { name: "Ultrasound", description: "Diagnostic and interventional ultrasound for image-guided procedures." },
  { name: "CT scan", description: "Multi-slice CT for staging, surgical planning and follow-up." },
  { name: "MRI", description: "High-contrast soft-tissue imaging for accurate local staging." },
  { name: "PET-CT", description: "Metabolic imaging for staging and response assessment." },
  { name: "Pathology laboratory", description: "Histopathology, cytology and frozen-section support during surgery." },
  { name: "Blood bank", description: "Screened blood products and transfusion support for complex surgery." },
  { name: "Surgical intensive care", description: "Dedicated critical care for post-operative monitoring and recovery." },
  { name: "Day care services", description: "Short-stay procedures, wound care and chemotherapy support." },
  { name: "Palliative care", description: "Pain and symptom management integrated with curative treatment." },
  { name: "Physiotherapy & rehabilitation", description: "Movement, swallowing and functional recovery after cancer surgery." },
  { name: "Nutrition & counselling", description: "Dietary planning and psychosocial support for patients and families." },
];

const doctors = [
  { name: "Dr. Anand Krishnamurthy", designation: "HOD & Senior Consultant", specialty: "Surgical Oncology", image: "" },
  { name: "Dr. G. Selvi", designation: "Senior Consultant", specialty: "Surgical Oncology", image: "" },
  { name: "Dr. Anand Raj", designation: "Consultant", specialty: "Surgical Oncology", image: "" },
  { name: "Dr. S. Suresh", designation: "Consultant", specialty: "Surgical Oncology", image: "" },
  { name: "Dr. S. Sivakumar", designation: "Consultant", specialty: "Surgical Oncology", image: "" },
  { name: "Dr. M. Dhanasekar", designation: "Consultant", specialty: "Surgical Oncology", image: "" },
];

const team = {
  heading: "One team, around every patient",
  description:
    "Surgical oncologists, anaesthetists, nurses, physiotherapists, nutritionists, counsellors and support staff work together across diagnosis, surgery, recovery and follow-up. Our team meets regularly to review complex cases and coordinate care.",
  image: "",
};

const contact = {
  heading: "Contact Surgical Oncology",
  address: "Cancer Institute (WIA), 38 Sardar Patel Road, Adyar, Chennai 600 020, Tamil Nadu, India",
  phone: "044-2220 7151",
  email: "info@cancerinstitute.org.in",
  hours: "Monday–Saturday, 8:00 AM – 5:00 PM",
  note: "For appointments and referrals, please contact the hospital reception. In an emergency, go to the nearest emergency department.",
};

const seo = {
  title: "Surgical Oncology — Cancer Institute (WIA), Chennai",
  description:
    "Comprehensive surgical oncology care at the Cancer Institute (WIA), Chennai: breast, gastrointestinal, head and neck, gynaecologic, genitourinary, thoracic and skin cancers.",
};

const fields: ContentField[] = [
  field("title", "Page title", "shortText", { required: true }),
  field("slug", "Slug", "slug", { required: true, unique: true }),
  field("hero_eyebrow", "Hero eyebrow", "shortText"),
  field("hero_title", "Hero title", "shortText", { required: true }),
  field("hero_description", "Hero description", "longText"),
  field("hero_image", "Hero image", "media", { media: { accept: "image" } }),
  field("hero_actions", "Hero actions", "richText", {
    description: "Rich text for the page actions.",
  }),
  field("overview_title", "Overview heading", "shortText"),
  field("overview_body", "Overview", "richText", { required: true }),
  field("overview_tags", "Focus areas", "multiSelect", {
    options: [
      { label: "Advanced surgical procedures", value: "advanced-surgical-procedures" },
      { label: "Robotic-assisted surgery", value: "robotic-assisted-surgery" },
      { label: "Minimally invasive surgery", value: "minimally-invasive-surgery" },
      { label: "Cytoreductive surgery", value: "cytoreductive-surgery" },
    ],
  }),
  field("quote", "Pull quote", "richText", { description: "Rich text pull quote with attribution." }),
  field("conditions", "Conditions we treat", "richText", {
    description: "Rich text listing the conditions treated.",
  }),
  field("treatments", "Treatments", "richText", {
    description: "Rich text describing the treatments offered.",
  }),
  field("treatment_options", "Treatment options", "richText", {
    description: "Rich text describing treatment options.",
  }),
  field("prevention", "Prevention & early detection", "richText", {
    description: "Rich text for prevention and early detection.",
  }),
  field("warning_signs", "When to consult", "richText", {
    description: "Rich text listing warning signs.",
  }),
  field("facilities", "Facilities & capabilities", "richText", {
    description: "Rich text describing facilities and capabilities.",
  }),
  field("doctors", "Our doctors", "richText", {
    description: "Rich text listing the doctors.",
  }),
  field("team", "Our team", "richText", {
    description: "Rich text describing the team.",
  }),
  field("contact", "Contact", "richText", {
    description: "Rich text contact information.",
  }),
  field("seo", "SEO metadata", "richText", { description: "Rich text SEO metadata." }),
];

async function main() {
  const userRecord = await findUserByEmail("misham@wigoh.ai");
  if (!userRecord) throw new Error("misham@wigoh.ai not found in the emulator");
  const user: User = publicUser(userRecord);
  const workspace = await findWorkspaceBySlug("cancer-institute");
  if (!workspace) throw new Error("cancer-institute workspace not found");
  const member = await getMember(workspace.id, user.id);
  if (!member) throw new Error("Membership not found");
  const environment = await getEnvironment(workspace.id, "master");
  if (!environment) throw new Error("master environment not found");

  const ctx: WorkspaceContext = {
    actor: user,
    workspace,
    member,
    role: member.role,
    environmentId: "master",
    environment,
  };

  const existingType = await findContentTypeByApiId(workspace.id, "master", "page");
  const contentType = existingType
    ? await updateContentType(ctx, existingType.id, {
        name: "Page",
        description:
          "Reusable page content for the website. Header, footer and global navigation are managed separately.",
        fields,
        status: "active",
      })
    : await createContentType(ctx, {
        name: "Page",
        apiId: "page",
        description:
          "Reusable page content for the website. Header, footer and global navigation are managed separately.",
        fields,
      });

  console.log(`content type: ${contentType.id} (${contentType.apiId}) v${contentType.version}`);

  const pageFields = {
    title: "About — Surgical Oncology",
    slug: "about",
    hero_eyebrow: "Department of Surgical Oncology",
    hero_title: "Surgical Oncology",
    hero_description:
      "Comprehensive, evidence-based surgical care for cancer patients at the Cancer Institute (WIA), Chennai — combining surgical precision, multidisciplinary planning and compassion.",
    hero_actions: [
      { label: "Book an appointment", href: "#contact", style: "primary" },
      { label: "Find a doctor", href: "#doctors", style: "secondary" },
    ],
    overview_title: "Department overview",
    overview_body: overviewBody,
    overview_tags: [
      "advanced-surgical-procedures",
      "robotic-assisted-surgery",
      "minimally-invasive-surgery",
      "cytoreductive-surgery",
    ],
    quote,
    conditions,
    treatments,
    treatment_options: treatmentOptions,
    prevention,
    warning_signs: warningSigns,
    facilities,
    doctors,
    team,
    contact,
    seo,
  };

  const richPageFields = Object.fromEntries(
    Object.entries(pageFields).map(([fieldId, value]) => {
      const definition = fields.find((item) => item.id === fieldId);
      return [
        fieldId,
        definition?.type === "richText" ? jsonToRichText(fieldId, value) : value,
      ];
    }),
  );

  const existingEntries = await listEntries(workspace.id, "master", {
    where: [
      { field: "contentTypeId", op: "==", value: contentType.id },
      { field: "slug", op: "==", value: "about" },
    ],
    limit: 1,
  });

  let entry = existingEntries.items[0];
  if (entry) {
    entry = await updateEntryForContext(ctx, entry.id, { fields: richPageFields });
    console.log(`page entry updated: ${entry.id} v${entry.draftVersion}`);
  } else {
    entry = await createEntryForContext(ctx, {
      contentTypeId: contentType.id,
      fields: richPageFields,
    });
    console.log(`page entry created: ${entry.id} v${entry.draftVersion}`);
  }

  const published = await publishEntry(ctx, entry.id);
  console.log(`page published: ${published.published.id} v${published.published.version}`);
  console.log(
    `editor: http://localhost:3000/w/${workspace.slug}/entries/${contentType.apiId}/${entry.id}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
