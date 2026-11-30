import React, { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Scale, Mail, Phone, MapPin, Calendar, Building } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormError';
import {
  companyLegalSchema,
  CompanyLegalFormData,
} from '../schemas/company-legal.schema';
import { CompanyLegalDetails } from '../types/company-registration.types';

interface CompanyLegalFormProps {
  initialValues?: CompanyLegalDetails;
  onNext: (data: CompanyLegalDetails) => void;
  onBack: () => void;
}

export const CompanyLegalForm: React.FC<CompanyLegalFormProps> = ({
  initialValues,
  onNext,
  onBack,
}) => {
  const dateInputRef = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CompanyLegalFormData>({
    resolver: zodResolver(companyLegalSchema),
    defaultValues: {
      country: 'IN',
      cinOrLlpin: initialValues?.cinOrLlpin || '',
      gstin: initialValues?.gstin || '',
      dateOfIncorporation: initialValues?.dateOfIncorporation || '',
      legalEntityType: initialValues?.legalEntityType || '',
      registeredOfficeAddress: initialValues?.registeredOfficeAddress || '',
      state: initialValues?.state || '',
      city: initialValues?.city || '',
      pinCode: initialValues?.pinCode || '',
      complianceEmail: initialValues?.complianceEmail || '',
      corporatePhone: initialValues?.corporatePhone || '',
    },
  });

  const onSubmit = (data: CompanyLegalFormData) => {
    onNext(data as CompanyLegalDetails);
  };

  const { ref: dateRegisterRef, ...dateRegisterRest } = register('dateOfIncorporation');

  const openCalendar = () => {
    if (dateInputRef.current) {
      if ('showPicker' in HTMLInputElement.prototype) {
        try {
          dateInputRef.current.showPicker();
        } catch {
          dateInputRef.current.focus();
        }
      } else {
        dateInputRef.current.focus();
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="space-y-1">
        <h3 className="text-lg font-semibold text-white">2. Legal & Corporate Verification Details</h3>
        <p className="text-xs text-zinc-400">
          Provide your formal Indian corporate jurisdiction credentials for statutory compliance.
        </p>
      </div>

      <div className="space-y-4">
        {/* CIN / LLPIN & GSTIN */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-[#00D2FF]" />
              <span>CIN / LLPIN *</span>
            </label>
            <Input
              placeholder="e.g. U72900KA2020PTC123456"
              {...register('cinOrLlpin')}
            />
            {errors.cinOrLlpin && <FormError message={errors.cinOrLlpin.message} />}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">GSTIN (Optional / Applicable)</label>
            <Input
              placeholder="e.g. 29AAAAA0000A1Z5"
              {...register('gstin')}
            />
            {errors.gstin && <FormError message={errors.gstin.message} />}
          </div>
        </div>

        {/* Date of Incorporation & Legal Entity Type */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#00D2FF]" />
              <span>Date of Incorporation *</span>
            </label>
            <div className="relative">
              <input
                type="date"
                ref={(e) => {
                  dateRegisterRef(e);
                  dateInputRef.current = e;
                }}
                {...dateRegisterRest}
                onClick={openCalendar}
                className="w-full bg-[#10141D] border border-[#232B3B] text-zinc-200 text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-[#00D2FF] cursor-pointer"
              />
            </div>
            {errors.dateOfIncorporation && (
              <FormError message={errors.dateOfIncorporation.message} />
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-zinc-400" />
              <span>Legal Entity Type *</span>
            </label>
            <select
              {...register('legalEntityType')}
              className="w-full bg-[#10141D] border border-[#232B3B] text-zinc-200 text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-[#00D2FF]"
            >
              <option value="">Select entity structure...</option>
              <option value="Private Limited Company">Private Limited Company (Pvt Ltd)</option>
              <option value="Public Limited Company">Public Limited Company (Ltd)</option>
              <option value="Limited Liability Partnership">Limited Liability Partnership (LLP)</option>
              <option value="One Person Company">One Person Company (OPC)</option>
              <option value="Partnership Firm">Partnership Firm</option>
              <option value="Sole Proprietorship">Sole Proprietorship</option>
            </select>
            {errors.legalEntityType && (
              <FormError message={errors.legalEntityType.message} />
            )}
          </div>
        </div>

        {/* Registered Office Address */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-zinc-400" />
            <span>Registered Office Address *</span>
          </label>
          <Input
            placeholder="Suite / Street / Building details"
            {...register('registeredOfficeAddress')}
          />
          {errors.registeredOfficeAddress && (
            <FormError message={errors.registeredOfficeAddress.message} />
          )}
        </div>

        {/* State, City, 6-digit PIN Code */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">State *</label>
            <Input
              placeholder="e.g. Karnataka"
              {...register('state')}
            />
            {errors.state && <FormError message={errors.state.message} />}
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">City *</label>
            <Input
              placeholder="e.g. Bengaluru"
              {...register('city')}
            />
            {errors.city && <FormError message={errors.city.message} />}
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-300">PIN Code (6 digits) *</label>
            <Input
              placeholder="e.g. 560001"
              maxLength={6}
              {...register('pinCode')}
            />
            {errors.pinCode && <FormError message={errors.pinCode.message} />}
          </div>
        </div>

        {/* Corporate Communication */}
        <div className="pt-3 border-t border-[#232B3B]/60 space-y-4">
          <h4 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider font-mono">
            Corporate Compliance Communication
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#00D2FF]" />
                <span>Corporate Compliance Email *</span>
              </label>
              <Input
                type="email"
                placeholder="compliance@company.com"
                {...register('complianceEmail')}
              />
              {errors.complianceEmail && (
                <FormError message={errors.complianceEmail.message} />
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#00D2FF]" />
                <span>Corporate Phone Number (10 digits) *</span>
              </label>
              <Input
                placeholder="e.g. 9876543210"
                maxLength={10}
                {...register('corporatePhone')}
              />
              {errors.corporatePhone && (
                <FormError message={errors.corporatePhone.message} />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="pt-4 flex items-center justify-between">
        <Button
          type="button"
          onClick={onBack}
          variant="outline"
          className="border-[#283244] text-zinc-300 hover:bg-[#1A2230] text-xs px-5 py-2.5 rounded-lg flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Company Info</span>
        </Button>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="bg-gradient-to-r from-[#00D2FF] to-[#00F0FF] hover:opacity-90 text-black font-semibold text-xs px-6 py-2.5 rounded-lg flex items-center gap-2"
        >
          <span>Continue to Verification Documents</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </form>
  );
};
