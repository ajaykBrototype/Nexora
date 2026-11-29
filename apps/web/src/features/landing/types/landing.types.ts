export interface JobCategory {
  id: string;
  title: string;
  openings: number;
  salaryRange: string;
  iconName: string;
  isHot?: boolean;
}

export interface PartnerCompany {
  id: string;
  name: string;
  tagline: string;
  logoLetter: string;
  logoBg: string;
  openRoles: number;
  featuredRole: string;
  rating: string;
}

export interface JobOpening {
  id: string;
  title: string;
  company: string;
  logoLetter: string;
  logoBg: string;
  location: string;
  type: string;
  salary: string;
  tags: string[];
  isVerified?: boolean;
  postedAt: string;
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  avatarText: string;
  quote: string;
  matchTime: string;
  company: string;
  rating: number;
}
