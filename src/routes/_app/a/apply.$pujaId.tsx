import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Clock, Loader2 } from 'lucide-react';
import { useState } from 'react';

import { BottomBar, ChipsMulti, Level2Page, PageBar, useGoBack } from '@/components/design/kit';
import { QueryError } from '@/components/shared/query-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { shortDuration } from '@/features/partner/format';
import { PujaImage } from '@/features/puja/components/puja-image';
import { useSaveApplication } from '@/features/puja/hooks';
import { pujaQueries } from '@/features/puja/queries';
import type { CatalogueItem } from '@/features/puja/schemas';

/** Only when the pooja itself lists no languages (puja-service `languages` is empty). */
const FALLBACK_LANGUAGES = ['Hindi', 'Sanskrit', 'English'];

/** Partner Level 2: apply for a pooja, or change an application our team has not reviewed yet. */
export const Route = createFileRoute('/_app/a/apply/$pujaId')({
  component: ApplyPage,
});

function ApplyPage() {
  const { pujaId } = Route.useParams();
  const catalogue = useQuery(pujaQueries.catalogue());
  const item = catalogue.data?.find((p) => p.id === pujaId);

  return (
    <Level2Page>
      <PageBar fallback="/a" backLabel="Back to poojas" title="Apply" />
      {catalogue.isPending ? (
        <div className="flex flex-col gap-4 p-5">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : catalogue.isError ? (
        <div className="p-5">
          <QueryError error={catalogue.error} onRetry={() => void catalogue.refetch()} />
        </div>
      ) : !item ? (
        <div className="p-5">
          <QueryError error={new Error('This pooja is not open for applications.')} />
        </div>
      ) : (
        <ApplyForm key={item.id} item={item} />
      )}
    </Level2Page>
  );
}

function ApplyForm({ item }: { item: CatalogueItem }) {
  const app = item.application;
  // Only a new application, one under review, or a refused or removed one can be sent from here.
  const isUpdate = app?.status === 'APPLIED';
  const save = useSaveApplication();
  const goBack = useGoBack('/a');
  const [sent, setSent] = useState(false);
  const [experience, setExperience] = useState(app?.pujaExperience ?? '');
  // The pooja's own languages (from puja-service), plus any the pandit already gave.
  const pujaLanguages = item.languages.length ? item.languages : FALLBACK_LANGUAGES;
  const [languages, setLanguages] = useState<string[]>(app?.languages ?? []);
  const [place, setPlace] = useState(app?.templeOrCity ?? '');
  const [about, setAbout] = useState(app?.about ?? '');
  const options = [...pujaLanguages, ...languages.filter((l) => !pujaLanguages.includes(l))];

  if (sent) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3.5 p-6 text-center">
        <div className="flex size-[72px] items-center justify-center rounded-full bg-[#fff6dd] text-saffron-text">
          <Clock className="size-[34px]" />
        </div>
        <h2 className="text-[22px] font-bold">{isUpdate ? 'Details saved' : 'Applied'}</h2>
        <p className="max-w-[290px] text-[15px] leading-relaxed text-muted-foreground">
          We will check it and tell you. You can change your details till then.
        </p>
        <Button variant="ink" size="lg" className="mt-4 w-full" onClick={goBack}>
          Back to poojas
        </Button>
      </div>
    );
  }

  const submit = () =>
    save.mutate(
      {
        pujaId: item.id,
        isUpdate,
        body: {
          pujaExperience: experience.trim(),
          languages,
          templeOrCity: place.trim(),
          about: about.trim(),
        },
      },
      { onSuccess: () => setSent(true) },
    );

  return (
    <>
      <div className="flex flex-1 flex-col gap-[18px] px-5 pt-4 pb-5">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5">
          <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-sand">
            <PujaImage src={item.images[0]} />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[17px] font-bold">{item.name}</span>
            <span className="text-[13px] text-muted-foreground">
              {[shortDuration(item.durationMinutes), 'price is set by us'].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          You can skip any box. More details help us say yes faster.
        </p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="exp" className="text-sm font-semibold">
            How long have you done this pooja?
          </Label>
          <Textarea
            id="exp"
            rows={3}
            maxLength={500}
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            placeholder={`e.g. I have done ${item.name} for 12 years`}
            className="resize-none"
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Languages</span>
          <ChipsMulti label="Languages" value={languages} onChange={setLanguages} options={options} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="loc" className="text-sm font-semibold">
            Your temple or city
          </Label>
          <Input
            id="loc"
            maxLength={120}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="e.g. Kalkaji Mandir, Delhi"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="about" className="text-sm font-semibold">
            About you
          </Label>
          <Textarea
            id="about"
            rows={3}
            maxLength={1000}
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            placeholder="Tell users a little about you"
            className="resize-none"
          />
        </div>
      </div>
      <BottomBar>
        <Button size="lg" disabled={save.isPending} onClick={submit}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {isUpdate ? 'Save changes' : 'Apply now'}
        </Button>
      </BottomBar>
    </>
  );
}
