import { Button, Grid, Typography } from '@/storefront/shared/ui/PageMaterial';

export type PromoItem = {
  code: string;
  title: string;
  text: string;
  term: string;
};

export function PromoList({
  mobile,
  items,
  onApply,
}: {
  mobile: boolean;
  items: PromoItem[];
  onApply: (code: string, index: number) => void;
}) {
  const cards = items.map((item, index) => (
    <PromoCard
      key={item.code}
      {...item}
      mobile={mobile}
      onApply={() => onApply(item.code, index)}
    />
  ));
  return mobile ? (
    <div className="promoList promokodyMain">{cards}</div>
  ) : (
    <Grid size={12} className="promo_list_active">
      {cards}
    </Grid>
  );
}

function PromoCard({
  mobile,
  title,
  text,
  term,
  code,
  onApply,
}: PromoItem & {
  mobile: boolean;
  onApply: () => void;
}) {
  const color = 'rgba(233, 71, 35, 0.5)';
  return mobile ? (
    <div className="promoCardMobile">
      <div className="promokodyName">
        <span>{title}</span>
        <span>{text}</span>
        <span style={{ background: color }} />
      </div>
      <span className="dates">Срок действия: {term}</span>
      <Button
        className="promokodyBTN"
        variant="contained"
        style={{ backgroundColor: color, border: 'none' }}
        onClick={onApply}
      >
        <span style={{ color: 'rgba(0,0,0,.8)' }}>{code}</span>
      </Button>
    </div>
  ) : (
    <div className="promoCard">
      <div>
        <Typography component="span" className="title">
          {title}
        </Typography>
        <Typography component="span" className="text">
          {text}
        </Typography>
      </div>
      <div>
        <Typography component="span" className="endText">
          До окончания срока осталось:
        </Typography>
        <Typography component="span" className="endDate">
          {term}
        </Typography>
        <button type="button" className="profile-button name" onClick={onApply}>
          <Typography component="span">{code}</Typography>
        </button>
      </div>
    </div>
  );
}
