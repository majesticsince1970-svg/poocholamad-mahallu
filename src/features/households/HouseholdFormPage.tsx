import React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthContext'
import { useMahalluDb, useInvalidateMahallu } from '@/lib/queries'
import { apiSaveHousehold } from '@/lib/api'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button, Card, CardContent, Input, Label, Select, Textarea } from '@/components/ui/primitives'

const schema = z.object({
  house_code: z.string().min(3, 'House code is required (e.g. PMC-142)'),
  house_name: z.string().min(2, 'House name is required'),
  house_name_ml: z.string().optional(),
  area_id: z.string().min(1, 'Select an area'),
  address_line: z.string().optional(),
  landmark: z.string().optional(),
  post_office: z.string().optional(),
  pincode: z.string().regex(/^([0-9]{6})?$/, 'Pincode must be 6 digits').optional(),
  ration_card_type: z.enum(['APL', 'BPL', 'AAY', 'none']),
  ownership: z.enum(['own', 'rented']),
  fee_category_id: z.string().min(1),
  status: z.enum(['active', 'moved_out', 'merged', 'inactive']),
  notes: z.string().optional(),
  consent: z.boolean().refine((v) => v, 'Census consent must be recorded'),
})

type FormValues = z.infer<typeof schema>

export const HouseholdFormPage: React.FC = () => {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ml'
  const { user } = useAuth()
  const { data: db } = useMahalluDb()
  const invalidate = useInvalidateMahallu()
  const navigate = useNavigate()

  const existing = db?.households.find((h) => h.id === id)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: existing
      ? {
          house_code: existing.house_code,
          house_name: existing.house_name,
          house_name_ml: existing.house_name_ml,
          area_id: existing.area_id,
          address_line: existing.address_line,
          landmark: existing.landmark,
          post_office: existing.post_office,
          pincode: existing.pincode,
          ration_card_type: existing.ration_card_type,
          ownership: existing.ownership,
          fee_category_id: existing.fee_category_id,
          status: existing.status,
          notes: existing.notes,
          consent: true,
        }
      : {
          house_code: `PMC-${String((db?.households.length ?? 40) + 141).padStart(3, '0')}`,
          area_id: db?.areas[0]?.id ?? '',
          post_office: 'Poocholamad',
          pincode: '676505',
          ration_card_type: 'APL',
          ownership: 'own',
          fee_category_id: db?.fee_categories[0]?.id ?? '',
          status: 'active',
          consent: true,
        },
  })

  if (!db) return null

  const onSubmit = async (values: FormValues) => {
    try {
      const saved = await apiSaveHousehold(
        user,
        {
          house_code: values.house_code.trim(),
          house_name: values.house_name.trim(),
          house_name_ml: values.house_name_ml?.trim() ?? '',
          area_id: values.area_id,
          address_line: values.address_line?.trim() ?? '',
          landmark: values.landmark?.trim() ?? '',
          post_office: values.post_office?.trim() ?? 'Poocholamad',
          pincode: values.pincode?.trim() ?? '676505',
          ration_card_type: values.ration_card_type,
          ownership: values.ownership,
          fee_category_id: values.fee_category_id,
          status: values.status,
          notes: values.notes?.trim() ?? '',
          consent_given_at: existing?.consent_given_at ?? new Date().toISOString(),
        },
        existing?.id
      )
      invalidate()
      toast.success(isEdit ? 'Household updated' : `Household ${saved.house_code} created`)
      navigate(`/admin/households/${saved.id}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save household')
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <Breadcrumbs
        items={[
          { label: t('nav.dashboard'), to: '/admin' },
          { label: t('nav.households'), to: '/admin/households' },
          { label: isEdit ? existing?.house_code ?? 'Edit' : t('household.addHousehold') },
        ]}
      />

      <h1 className="text-2xl font-bold text-[#073B33]">
        {isEdit ? t('household.editHousehold') : t('household.addHousehold')}
      </h1>

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="house_code">{t('household.houseCode')} *</Label>
                <Input id="house_code" {...register('house_code')} className="font-mono" />
                {errors.house_code && <p className="text-xs text-[#EF6B4F] mt-1">{errors.house_code.message}</p>}
              </div>
              <div>
                <Label htmlFor="house_name">{t('household.houseName')} *</Label>
                <Input id="house_name" {...register('house_name')} placeholder="e.g. Thottathil House" />
                {errors.house_name && <p className="text-xs text-[#EF6B4F] mt-1">{errors.house_name.message}</p>}
              </div>
              <div>
                <Label htmlFor="house_name_ml">{t('household.houseNameMl')}</Label>
                <Input id="house_name_ml" {...register('house_name_ml')} placeholder="തോട്ടത്തിൽ ഹൗസ്" />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="area_id">{t('common.area')} *</Label>
                <Select id="area_id" {...register('area_id')}>
                  {db.areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} — {lang === 'ml' ? a.name_ml : a.name_en}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="fee_category_id">{t('common.feeCategory')} *</Label>
                <Select id="fee_category_id" {...register('fee_category_id')}>
                  {db.fee_categories.map((f) => (
                    <option key={f.id} value={f.id}>
                      {lang === 'ml' ? f.name_ml : f.name_en} (₹{f.monthly_amount}/mo)
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="status">{t('common.status')}</Label>
                <Select id="status" {...register('status')}>
                  <option value="active">Active</option>
                  <option value="moved_out">Moved Out</option>
                  <option value="merged">Merged</option>
                  <option value="inactive">Inactive</option>
                </Select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="address_line">{t('household.address')}</Label>
                <Input id="address_line" {...register('address_line')} />
              </div>
              <div>
                <Label htmlFor="landmark">{t('household.landmark')}</Label>
                <Input id="landmark" {...register('landmark')} />
              </div>
            </div>

            <div className="grid sm:grid-cols-4 gap-4">
              <div>
                <Label htmlFor="post_office">Post Office</Label>
                <Input id="post_office" {...register('post_office')} />
              </div>
              <div>
                <Label htmlFor="pincode">{t('household.pincode')}</Label>
                <Input id="pincode" {...register('pincode')} maxLength={6} />
                {errors.pincode && <p className="text-xs text-[#EF6B4F] mt-1">{errors.pincode.message}</p>}
              </div>
              <div>
                <Label htmlFor="ration_card_type">{t('common.rationCard')}</Label>
                <Select id="ration_card_type" {...register('ration_card_type')}>
                  <option value="APL">APL</option>
                  <option value="BPL">BPL</option>
                  <option value="AAY">AAY</option>
                  <option value="none">None</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ownership">{t('common.ownership')}</Label>
                <Select id="ownership" {...register('ownership')}>
                  <option value="own">{t('common.own')}</option>
                  <option value="rented">{t('common.rented')}</option>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="notes">Private Committee Notes</Label>
              <Textarea id="notes" {...register('notes')} placeholder="Internal notes visible to committee only" />
            </div>

            <div className="p-4 rounded-xl bg-[#FBF8F1] border border-[#E7E0D3]">
              <label className="flex items-start gap-2.5 text-sm cursor-pointer">
                <input type="checkbox" {...register('consent')} className="mt-1 w-4 h-4 accent-[#0E8A62]" />
                <span>
                  <strong>{t('household.consent')}</strong>
                  <span className="block text-xs text-[#5A6D66] mt-0.5">
                    {lang === 'ml' ? db.settings.consent_text_ml : db.settings.consent_text_en}
                  </span>
                </span>
              </label>
              {errors.consent && <p className="text-xs text-[#EF6B4F] mt-1">{errors.consent.message}</p>}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button type="submit">{t('common.save')}</Button>
              <Button type="button" variant="outline" onClick={() => navigate(-1)}>
                {t('common.cancel')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
