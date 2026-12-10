import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, GraduationCap, Heart, Shield, Stethoscope, Users, XCircle } from "lucide-react";
import { insertDemoRequestSchema, type InsertDemoRequest } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

/**
 * Demo and access request form. Physicians verify an active MD/DO NPI against
 * the CMS registry before submitting; requests post to /api/demo-requests.
 */
type MemberType = "physician" | "nurse" | "medstudent" | "other";

const MEMBER_TYPES: { id: MemberType; label: string; sub: string; icon: ReactNode; badge?: string }[] = [
  {
    id: "physician",
    label: "Physician",
    sub: "MD · DO · MBBS",
    icon: <Stethoscope className="w-5 h-5" />,
    badge: "NPI required",
  },
  {
    id: "nurse",
    label: "Nurse / NP / PA",
    sub: "RN · NP · PA-C · CRNA",
    icon: <Heart className="w-5 h-5" />,
  },
  {
    id: "medstudent",
    label: "Medical Student",
    sub: "MS1 – MS4 · Intern · Resident",
    icon: <GraduationCap className="w-5 h-5" />,
  },
  {
    id: "other",
    label: "Other Provider",
    sub: "Pharmacist · PT · Allied Health",
    icon: <Users className="w-5 h-5" />,
  },
];

export function DemoForm() {
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);
  const [memberType, setMemberType] = useState<MemberType>("physician");
  const [npiNumber, setNpiNumber] = useState("");
  const [npiStatus, setNpiStatus] = useState<"idle" | "verifying" | "verified" | "failed">("idle");
  const [npiData, setNpiData] = useState<{ name: string; credential: string; taxonomy: string } | null>(null);
  const [school, setSchool] = useState("");
  const [gradYear, setGradYear] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");

  const isPhysician = memberType === "physician";
  const isMedStudent = memberType === "medstudent";
  const canSubmit = isPhysician ? npiStatus === "verified" : true;

  function handleTypeChange(t: MemberType) {
    setMemberType(t);
    setNpiNumber("");
    setNpiStatus("idle");
    setNpiData(null);
  }

  async function verifyNpi() {
    if (npiNumber.length !== 10 || !/^\d+$/.test(npiNumber)) {
      toast({ title: "Invalid NPI", description: "NPI must be exactly 10 digits.", variant: "destructive" });
      return;
    }
    setNpiStatus("verifying");
    try {
      const res = await fetch(`https://npiregistry.cms.hhs.gov/api/?number=${npiNumber}&version=2.1`);
      const data = await res.json();
      if (data.result_count > 0) {
        const result = data.results[0];
        const cred = (result.basic?.credential || "").trim();
        const isPhysicianCred = /^(MD|DO|MBBS|MBBCh|MBBChB)/i.test(cred);
        const enumType = result.enumeration_type;
        const status = result.basic?.status;
        if (enumType === "NPI-1" && status === "A" && isPhysicianCred) {
          const primaryTax = result.taxonomies?.find((t: { primary: boolean }) => t.primary) || result.taxonomies?.[0];
          setNpiData({
            name: `${result.basic.first_name} ${result.basic.last_name}, ${cred}`,
            credential: cred,
            taxonomy: primaryTax?.desc || "Physician",
          });
          setNpiStatus("verified");
          toast({ title: "NPI verified", description: `Verified: ${result.basic.first_name} ${result.basic.last_name}, ${cred}` });
        } else {
          setNpiStatus("failed");
          toast({ title: "Verification failed", description: "This NPI does not belong to an active MD/DO physician.", variant: "destructive" });
        }
      } else {
        setNpiStatus("failed");
        toast({ title: "NPI not found", description: "No provider found with this NPI number.", variant: "destructive" });
      }
    } catch {
      setNpiStatus("failed");
      toast({ title: "Error", description: "Could not reach NPI registry. Please try again.", variant: "destructive" });
    }
  }

  const form = useForm<InsertDemoRequest>({
    resolver: zodResolver(insertDemoRequestSchema),
    defaultValues: { name: "", email: "", organization: "", role: "", message: "" },
  });

  const mutation = useMutation({
    mutationFn: async (data: InsertDemoRequest) => {
      const res = await apiRequest("POST", "/api/demo-requests", data);
      return res.json();
    },
    onSuccess: () => {
      setSubmitted(true);
      toast({ title: "Request received", description: "We'll review your request and be in touch soon." });
      form.reset();
    },
    onError: () => {
      toast({ title: "Error", description: "Something went wrong. Please try again.", variant: "destructive" });
    },
  });

  function onSubmit(data: InsertDemoRequest) {
    mutation.mutate({ ...data, role: data.role || memberType });
  }

  const namePlaceholder =
    memberType === "physician" ? "Dr. Jane Smith" :
    memberType === "nurse" ? "Jane Smith, RN" :
    memberType === "medstudent" ? "Jane Smith (MS3)" :
    "Jane Smith";

  const orgPlaceholder =
    memberType === "medstudent" ? "University of California – SF School of Medicine" :
    "Memorial Hospital / Health System";

  const rolePlaceholder =
    memberType === "physician" ? "Cardiologist, Hospitalist, etc." :
    memberType === "nurse" ? "ICU Nurse, ER NP, PA-C, etc." :
    memberType === "medstudent" ? "MS1, MS2, MS3, PGY-1 Resident, etc." :
    "Pharmacist, Physical Therapist, etc.";

  return (
    <div id="demo" className="rounded-3xl border border-[#dbe5e1] bg-white p-6 shadow-[0_30px_80px_-40px_rgba(12,34,48,0.35)] sm:p-8" data-testid="card-demo-form">
        <h2 className="font-display text-[1.6rem] font-medium tracking-[-0.015em] text-[#0c2230]" data-testid="text-demo-title">
          Tell us about you
        </h2>
        <p className="mt-2 mb-7 text-[15px] text-[#6b8089]">
          Pick the option that fits. Physicians verify with an NPI so the community stays clinical.
        </p>

        {submitted ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-[#0f766e]/30 shadow-sm" data-testid="text-demo-success">
            <div className="w-16 h-16 rounded-full bg-[#e2f1ed] flex items-center justify-center mx-auto mb-6">
              <Shield className="w-8 h-8 text-[#0f766e]" />
            </div>
            <h3 className="text-2xl font-bold text-[#0c2230] mb-2">Request received</h3>
            <p className="text-[#3d5561]">We'll review your request and be in touch shortly.</p>
            <Button
              onClick={() => { setSubmitted(false); setMemberType("physician"); }}
              className="mt-6 rounded-full bg-[#0f766e] text-white hover:bg-[#0b5d57]"
              data-testid="button-submit-another"
            >
              Submit another request
            </Button>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">

              {/* Member type selector */}
              <div className="grid grid-cols-2 gap-3" data-testid="member-type-selector">
                {MEMBER_TYPES.map(mt => (
                  <button
                    key={mt.id}
                    type="button"
                    onClick={() => handleTypeChange(mt.id)}
                    data-testid={`btn-member-type-${mt.id}`}
                    className={`relative flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-all ${
                      memberType === mt.id
                        ? "border-[#0f766e] bg-[#e2f1ed]/60"
                        : "border-[#dbe5e1] bg-white hover:border-[#c9d6d1]"
                    }`}
                  >
                    <span className={`mt-0.5 shrink-0 ${memberType === mt.id ? "text-[#0f766e]" : "text-[#6b8089]"}`}>
                      {mt.icon}
                    </span>
                    <span>
                      <span className={`block text-sm font-semibold ${memberType === mt.id ? "text-[#0f766e]" : "text-[#0c2230]"}`}>
                        {mt.label}
                      </span>
                      <span className="block text-xs text-[#6b8089] mt-0.5">{mt.sub}</span>
                    </span>
                    {mt.badge && (
                      <span className="absolute top-2 right-2 text-[10px] font-semibold bg-[#e2f1ed] text-[#0f766e] px-1.5 py-0.5 rounded-full">
                        {mt.badge}
                      </span>
                    )}
                    {memberType === mt.id && (
                      <CheckCircle2 className="absolute bottom-2 right-2 w-4 h-4 text-[#0f766e]" />
                    )}
                  </button>
                ))}
              </div>

              {/* NPI block, physicians only */}
              {isPhysician && (
                <div className={`rounded-xl border p-4 transition-colors ${npiStatus === "verified" ? "bg-green-50 border-green-300" : npiStatus === "failed" ? "bg-red-50 border-red-300" : "bg-[#f0f5f3] border-[#dbe5e1]"}`}>
                  <label className="text-[#0c2230] font-medium text-sm block mb-1">
                    NPI number <span className="text-red-500">*</span>
                    <span className="text-[#6b8089] font-normal ml-2 text-xs">Required for MD / DO verification</span>
                  </label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      value={npiNumber}
                      onChange={(e) => {
                        setNpiNumber(e.target.value.replace(/\D/g, "").slice(0, 10));
                        setNpiStatus("idle");
                        setNpiData(null);
                      }}
                      placeholder="10-digit NPI number"
                      className="bg-white border-[#c9d6d1] text-[#0c2230] placeholder:text-[#6b8089] focus-visible:ring-[#0f766e]/30 font-mono tracking-wider"
                      maxLength={10}
                      data-testid="input-npi-number"
                    />
                    <Button
                      type="button"
                      onClick={verifyNpi}
                      disabled={npiNumber.length !== 10 || npiStatus === "verifying"}
                      className="shrink-0 bg-[#0f766e] text-white hover:bg-[#0b5d57] disabled:opacity-50"
                      data-testid="button-verify-npi"
                    >
                      {npiStatus === "verifying" ? "Verifying…" : "Verify"}
                    </Button>
                  </div>
                  {npiStatus === "verified" && npiData && (
                    <div className="mt-2 flex items-center gap-2 text-green-700 text-xs" data-testid="text-npi-verified">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Verified: <strong>{npiData.name}</strong> · {npiData.taxonomy}</span>
                    </div>
                  )}
                  {npiStatus === "failed" && (
                    <div className="mt-2 flex items-center gap-2 text-red-600 text-xs" data-testid="text-npi-failed">
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>Verification failed. Only active MD/DO providers are accepted.</span>
                    </div>
                  )}
                  {npiStatus === "idle" && (
                    <p className="mt-2 text-[#6b8089] text-xs">
                      Don't know your NPI? Look it up at{" "}
                      <a href="https://npiregistry.cms.hhs.gov" target="_blank" rel="noopener noreferrer" className="text-[#0f766e] hover:underline">
                        npiregistry.cms.hhs.gov
                      </a>
                    </p>
                  )}
                </div>
              )}

              {/* Nurse, NP or PA: optional license */}
              {memberType === "nurse" && (
                <div className="rounded-xl border border-[#dbe5e1] bg-[#f0f5f3] p-4">
                  <label className="text-[#0c2230] font-medium text-sm block mb-1">
                    License or certification number
                    <span className="text-[#6b8089] font-normal ml-2 text-xs">Optional: RN, NP, PA, or CRNA license</span>
                  </label>
                  <Input
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    placeholder="e.g. RN1234567 or NPI (if applicable)"
                    className="mt-2 bg-white border-[#c9d6d1] text-[#0c2230] placeholder:text-[#6b8089] focus-visible:ring-[#0f766e]/30"
                    data-testid="input-license-number"
                  />
                  <p className="mt-2 text-[#3d5561] text-xs">No NPI? No problem. Your work email will be used for identity verification.</p>
                </div>
              )}

              {/* Medical student: school and year */}
              {isMedStudent && (
                <div className="rounded-xl border border-[#dbe5e1] bg-[#f0f5f3] p-4 space-y-3">
                  <p className="text-sm font-medium text-[#0c2230] mb-1 flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-[#b45309]" />
                    Medical school details
                  </p>
                  <div>
                    <label className="text-[#3d5561] text-xs font-medium block mb-1">School name</label>
                    <Input
                      value={school}
                      onChange={(e) => setSchool(e.target.value)}
                      placeholder="e.g. Harvard Medical School"
                      className="bg-white border-[#c9d6d1] text-[#0c2230] placeholder:text-[#6b8089] focus-visible:ring-[#0f766e]/30"
                      data-testid="input-med-school"
                    />
                  </div>
                  <div>
                    <label className="text-[#3d5561] text-xs font-medium block mb-1">Expected graduation year</label>
                    <Input
                      value={gradYear}
                      onChange={(e) => setGradYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      placeholder="e.g. 2027"
                      className="bg-white border-[#c9d6d1] text-[#0c2230] placeholder:text-[#6b8089] focus-visible:ring-[#0f766e]/30"
                      maxLength={4}
                      data-testid="input-grad-year"
                    />
                  </div>
                  <p className="text-[#3d5561] text-xs">Medical students get full access. No NPI required. Your .edu email is used for verification.</p>
                </div>
              )}

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[#0c2230] font-medium">Full name</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={namePlaceholder}
                        className="bg-white border-[#c9d6d1] text-[#0c2230] placeholder:text-[#6b8089] focus-visible:ring-[#0f766e]/30"
                        data-testid="input-demo-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[#0c2230] font-medium">
                      Work or school email
                      {isMedStudent && <span className="text-[#b45309] font-normal ml-1 text-xs">(.edu preferred)</span>}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        placeholder={isMedStudent ? "jane@med.ucsf.edu" : "jane@hospital.org"}
                        className="bg-white border-[#c9d6d1] text-[#0c2230] placeholder:text-[#6b8089] focus-visible:ring-[#0f766e]/30"
                        data-testid="input-demo-email"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="organization"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[#0c2230] font-medium">
                      {isMedStudent ? "Medical School" : "Hospital or organization"}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={orgPlaceholder}
                        className="bg-white border-[#c9d6d1] text-[#0c2230] placeholder:text-[#6b8089] focus-visible:ring-[#0f766e]/30"
                        data-testid="input-demo-organization"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[#0c2230] font-medium">
                      {memberType === "physician" ? "Specialty" : "Role or year"}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={rolePlaceholder}
                        className="bg-white border-[#c9d6d1] text-[#0c2230] placeholder:text-[#6b8089] focus-visible:ring-[#0f766e]/30"
                        data-testid="input-demo-role"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="message"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[#0c2230] font-medium">Message (optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder="Tell us how your organization or team plans to use the Ari platform..."
                        rows={4}
                        className="bg-white border-[#c9d6d1] text-[#0c2230] placeholder:text-[#6b8089] focus-visible:ring-[#0f766e]/30 resize-none"
                        data-testid="input-demo-message"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                className="w-full rounded-full bg-[#0f766e] text-white hover:bg-[#0b5d57] rounded-full font-semibold py-6 text-base"
                disabled={mutation.isPending || !canSubmit}
                data-testid="button-submit-demo"
              >
                {mutation.isPending ? "Sending..." : "Request a demo"}
              </Button>
              {isPhysician && npiStatus !== "verified" && (
                <p className="text-center text-[#6b8089] text-xs">Verify your NPI number above to submit</p>
              )}
              {!isPhysician && (
                <p className="text-center text-[#6b8089] text-xs">
                  Your application will be reviewed within 1–2 business days.
                </p>
              )}
            </form>
          </Form>
        )}
    </div>
  );
}
