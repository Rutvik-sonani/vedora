/**
 * Homepage testimonials.
 *
 * The entries below are fictional sample copy for development previews.
 * Replace them with confirmed customer feedback before treating this
 * section as genuine reviews. Set `sample` to false and add `rating`
 * only when a real customer has given that rating.
 */
export type Testimonial = {
  id: string;
  name: string;
  location: string;
  division: string;
  quote: string;
  /** 1–5. Omit unless the rating comes from actual customer feedback. */
  rating?: number;
  sample: boolean;
  format?: "text" | "image" | "video";
  title?: string;
  media?: { url: string; kind: "image" | "video" }[];
  verifiedPurchase?: boolean;
};

export const testimonialsIntro = {
  eyebrow: "Trust grows naturally",
  heading: "Words of Trust. Stories of Satisfaction.",
  subtitle: "Discover what customers appreciate about the VEDORA product experience.",
  sampleNotice:
    "The notes below are sample testimonials for this development preview. They are fictional and are not verified customer reviews.",
};

export const testimonials: Testimonial[] = [
  {
    id: "sample-aarav-mehta",
    name: "Aarav Mehta",
    location: "Ahmedabad, Gujarat",
    division: "VEDORA NATURALS",
    quote:
      "Really appreciate the natural product range and the variety of dehydrated fruit options. The presentation and overall product experience look promising.",
    sample: true,
  },
  {
    id: "sample-priya-sharma",
    name: "Priya Sharma",
    location: "Mumbai, Maharashtra",
    division: "VEDORA NUTRITION",
    quote:
      "I love exploring natural nutritional ingredients, and the VEDORA Nutrition product range caught my attention. Looking forward to exploring more products.",
    sample: true,
  },
  {
    id: "sample-rohan-patel",
    name: "Rohan Patel",
    location: "Surat, Gujarat",
    division: "VEDORA NATURALS",
    quote:
      "The variety of fruit and vegetable powder categories is interesting. It is great to see a brand bringing different natural ingredient options together.",
    sample: true,
  },
  {
    id: "sample-ananya-desai",
    name: "Ananya Desai",
    location: "Vadodara, Gujarat",
    division: "VEDORA NUTRITION",
    quote:
      "The focus on botanical and herbal ingredients makes this product range interesting. I appreciate the nature-inspired brand presentation.",
    sample: true,
  },
];
