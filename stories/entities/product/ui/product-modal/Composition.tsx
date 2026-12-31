import { Fragment, useState, type Ref } from 'react';
import { Typography } from '@/site/shared/ui/PageMaterial';
import type { RenderProductImage } from './model/types';
import { productDetails } from '../../model/productInfo';
import type { ProductItem } from '../product-card/model/types';

export function Details({
  product,
  mobile,
  onOpen,
  expanded,
  triggerRef,
}: {
  product: ProductItem;
  mobile: boolean;
  onOpen?: () => void;
  expanded?: boolean;
  triggerRef?: Ref<HTMLButtonElement>;
}) {
  const { rolls, pieces, weight } = productDetails(product);
  const number = parseInt(rolls || '0', 10);
  const width =
    number > 9
      ? '17.094017vw'
      : number > 4 && number < 9
        ? '15.384615vw'
        : '13.675213vw';
  const noPad =
    product.count_part === '1' && !['20', '21'].includes(product.cat_id);
  return (
    <div className="dop_text">
      {rolls &&
        (onOpen && product.rollsData?.length ? (
          <button
            type="button"
            ref={triggerRef}
            className="first_text story-product-control"
            onClick={onOpen}
            aria-expanded={expanded}
            style={mobile ? { width } : undefined}
          >
            {rolls}
          </button>
        ) : (
          <span className="first_text" style={mobile ? { width } : undefined}>
            {rolls}
          </span>
        ))}
      {pieces && (
        <span
          className={`second_text ${rolls ? 'dopSecondSet' : 'dopSecondDefault'}`}
        >
          {pieces}
          {product.cat_id === '14' && '*'}
        </span>
      )}
      {weight && (
        <span
          className={`third_text ${noPad ? 'dopThirdNoPad' : 'dopThirdPad'}`}
          style={
            mobile
              ? { justifyContent: rolls ? 'flex-end' : 'center' }
              : undefined
          }
        >
          {weight}
        </span>
      )}
    </div>
  );
}

interface CompositionProps {
  product: ProductItem;
  mobile: boolean;
  catalog: ProductItem[];
  renderImage: RenderProductImage;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export function Composition({
  product,
  catalog,
  mobile,
  onSelect,
  onClose,
  renderImage,
}: CompositionProps) {
  const [shadow, setShadow] = useState(false);
  const rows = product.rollsData ?? [];
  const content = rows.map((roll, index) => {
    const id = String(roll.id);
    const item = catalog.find((entry) => entry.id === id);
    const last = index === rows.length - 1;
    return (
      <Fragment key={`${id}-${index}`}>
        <div
          className={`SetItem ${last && !mobile ? 'setItemLast' : ''}`}
          style={
            mobile
              ? { marginTop: index === 0 ? '1.7094017vw' : '0.85470085vw' }
              : undefined
          }
        >
          <div className={mobile ? 'itemIndex' : 'itemNumber'}>
            <span className="ItemDesk">{index + 1}.</span>
          </div>
          <div
            className={`ProductModal-roll-image ${mobile ? 'ImgSet' : 'itemImg'}`}
          >
            {renderImage({
              src: roll.image,
              alt: roll.name,
              role: 'thumbnail',
              mobile,
            })}
          </div>
          <div className="itemDesc">
            <Typography
              className="ItemName"
              variant={mobile ? 'body1' : 'h5'}
              component="span"
            >
              {roll.name}
            </Typography>
            {mobile && item && (
              <div className="dop_text_set">
                <span>{productDetails(item).pieces}</span>
                <span>{productDetails(item).weight}</span>
              </div>
            )}
            <Typography
              className="ItemDesk"
              variant={mobile ? 'body1' : 'h5'}
              component="span"
            >
              {roll.description}
            </Typography>
          </div>
          {item && (
            <button
              className="story-open-roll"
              type="button"
              aria-label={`Открыть ${roll.name}`}
              onClick={() => onSelect(id)}
            />
          )}
        </div>
        {mobile && !last && <div className="SetDivider" />}
      </Fragment>
    );
  });

  if (mobile) {
    return (
      <div className="ContainerModalCardMobileSet">
        {shadow && <div className="blockShadowModalCardItemSet" />}
        <button
          type="button"
          className="lineModalCardMobileSet story-modal-handle"
          aria-label="Закрыть состав"
          onClick={onClose}
        />
        <div className="TitleModalCardModileSet">
          <span>{product.name}</span>
        </div>
        <Details product={product} mobile />
        <div className="lineModalCardMobileSet2" />
        <div className="ContainerSet">
          <div
            className="ItemModalCardMobileSet"
            onScroll={(event) => setShadow(event.currentTarget.scrollTop > 0)}
          >
            <div className="ListSet">{content}</div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="FirstItem">
      <div className="Table">
        <div className="Title">
          <Typography variant="h5" component="h2" className="ItemTitleSet">
            Сет состоит из {rows.length} роллов:
          </Typography>
        </div>
        <div className="List">{content}</div>
      </div>
    </div>
  );
}
