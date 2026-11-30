import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Globe, Users, Briefcase, ArrowRight, Upload, X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import { companyInfoSchema, CompanyInfoFormData } from '../schemas/company-info.schema';
import { CompanyInformation } from '../types/company-registration.types';

interface CompanyInformationFormProps {
  initialValues?: CompanyInformation;
  onNext: (data: CompanyInformation) => void;
}

const companySizeOptions = [
  '1-10 employees (Startup / Early Stage)',
  '11-50 employees (Growing Venture)',
  '51-200 employees (Scale-up)',
  '201-500 employees (Mid-Market)',
  '501-1000 employees (Upper Mid-Market)',
  '1000+ employees (Enterprise)',
];

const industrySectorOptions = [
  'AI & Machine Learning',
  'Software & SaaS',
  'Fintech & Financial Services',
  'Healthcare & Biotechnology',
  'E-Commerce & Retail Tech',
  'Cloud Infrastructure & DevOps',
  'Cybersecurity',
  'EdTech',
  'Hardware & Robotics',
  'Media, Gaming & Entertainment',
  'Consulting & Professional Services',
  'Other Technology Sector',
];

export const CompanyInformationForm: React.FC<CompanyInformationFormProps> = ({
  initialValues,
  onNext,
}) => {
  const [logoPreview, setLogoPreview] = React.useState<string | null>(initialValues?.logoUrl || null);
  const [logoFileName, setLogoFileName] = React.useState<string>(initialValues?.logoFileName || '');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CompanyInfoFormData>({
    resolver: zodResolver(companyInfoSchema),
    // All fields strictly initialized blank as requested
    defaultValues: {
      legalBusinessName: initialValues?.legalBusinessName || '',
      displayName: initialValues?.displayName || '',
      website: initialValues?.website || '',
      companySize: initialValues?.companySize || '',
      industrySector: initialValues?.industrySector || '',
      logoUrl: initialValues?.logoUrl || '',
      logoFileName: initialValues?.logoFileName || '',
    },
  });

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert('Company logo must be under 2MB.');
        return;
      }
      const url = URL.createObjectURL(file);
      setLogoPreview(url);
      setLogoFileName(file.name);
      setValue('logoUrl', url);
      setValue('logoFileName', file.name);
    }
  };

  const handleRemoveLogo = () => {
    setLogoPreview(null);
    setLogoFileName('');
    setValue('logoUrl', '');
    setValue('logoFileName', '');
  };

  const onSubmit = (data: CompanyInfoFormData) => {
    onNext({
      ...data,
      logoUrl: logoPreview || undefined,
      logoFileName: logoFileName || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="space-y-1">
        <h3 className="text-lg font-semibold text-white">1. Company Identity & Organization Profile</h3>
        <p className="text-xs text-zinc-400">
          Enter your organization's legal and public-facing identity details.
        </p>
      </div>

      {/* Company Logo Upload Box */}
      <div className="p-4 rounded-xl bg-[#121721] border border-[#212936] space-y-3">
        <label className="text-xs font-medium text-zinc-300 block">Company Logo / Brand Mark</label>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-xl border border-dashed border-[#2D3748] bg-[#0E131C] flex items-center justify-center overflow-hidden shrink-0">
            {logoPreview ? (
              <img src={logoPreview} alt="Logo preview" className="w-full h-full object-contain p-1" />
            ) : (
              <Building2 className="w-6 h-6 text-zinc-500" />
            )}
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            {logoFileName ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-300 truncate font-mono">{logoFileName}</span>
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="text-zinc-500 hover:text-red-400 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1B2230] border border-[#2B3545] hover:bg-[#222B3D] text-xs font-medium text-zinc-300 transition-colors">
                <Upload className="w-3.5 h-3.5 text-[#00D2FF]" />
                <span>Upload Logo (PNG, SVG, JPG - Max 2MB)</span>
                <input
                  type="file"
                  accept="image/png, image/jpeg, image/svg+xml"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </label>
            )}
            <p className="text-[11px] text-zinc-500">
              Recommended: 400x400 transparent PNG or SVG vector mark.
            </p>
          </div>
        </div>
      </div>

      {/* Grid Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-[#00D2FF]" />
            <span>Legal Business Name *</span>
          </label>
          <Input
            placeholder="e.g. Acme Technologies Private Limited"
            {...register('legalBusinessName')}
          />
          {errors.legalBusinessName && <FormError message={errors.legalBusinessName.message} />}
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-zinc-400" />
            <span>Display Name / DBA *</span>
          </label>
          <Input
            placeholder="e.g. Acme AI"
            {...register('displayName')}
          />
          {errors.displayName && <FormError message={errors.displayName.message} />}
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
          <Globe className="w-3.5 h-3.5 text-[#00D2FF]" />
          <span>Primary Corporate Website *</span>
        </label>
        <Input
          placeholder="https://company.com"
          {...register('website')}
        />
        {errors.website && <FormError message={errors.website.message} />}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-zinc-400" />
            <span>Company Size *</span>
          </label>
          <select
            {...register('companySize')}
            className="w-full bg-[#10141D] border border-[#232B3B] text-zinc-200 text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-[#00D2FF] transition-colors"
          >
            <option value="">Select organizational scale...</option>
            {companySizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {errors.companySize && <FormError message={errors.companySize.message} />}
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5 text-zinc-400" />
            <span>Industry Sector *</span>
          </label>
          <select
            {...register('industrySector')}
            className="w-full bg-[#10141D] border border-[#232B3B] text-zinc-200 text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-[#00D2FF] transition-colors"
          >
            <option value="">Select primary sector...</option>
            {industrySectorOptions.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>
          {errors.industrySector && <FormError message={errors.industrySector.message} />}
        </div>
      </div>

      {/* Actions */}
      <div className="pt-4 flex items-center justify-end">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="bg-gradient-to-r from-[#00D2FF] to-[#00F0FF] hover:opacity-90 text-black font-semibold text-xs px-6 py-2.5 rounded-lg flex items-center gap-2"
        >
          <span>Continue to Legal Details</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </form>
  );
};
