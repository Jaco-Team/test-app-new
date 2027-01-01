import {
  Button,
  Grid,
  List,
  ListItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@/storefront/shared/ui/PageMaterial';
import { HomeCartMobile } from '@/storefront/shared/ui/icons/cart';
import {
  CloseIconMin,
  EditPencilMobile,
} from '@/storefront/shared/ui/icons/profile';
import { parseAddressInput } from '@/storefront/shared/lib/streetAddress';
import {
  addressLabel,
  type Address,
} from '@/storefront/entities/profile/model/profile';

function streetLabel(item: Address) {
  const parts = parseAddressInput(item.street);
  const street = parts ? parts.street + ', д. ' + parts.home : item.street;
  return street + (item.flat ? ', кв. ' + item.flat : '');
}

export function AddressList({
  mobile,
  addresses,
  add,
  edit,
  remove,
}: {
  mobile: boolean;
  addresses: Address[];
  add: () => void;
  edit: (address: Address) => void;
  remove: (id: number) => void;
}) {
  return (
    <>
      {mobile ? (
        <>
          <List aria-label="Мои адреса">
            {addresses.map((item, index) => (
              <ListItem
                key={item.id}
                style={{
                  background: item.main ? 'rgba(0,0,0,.05)' : undefined,
                  borderTop:
                    index === 0 ? '.25641vw solid rgba(0,0,0,.2)' : 'none',
                }}
              >
                <button
                  type="button"
                  className="profile-button containerSpan"
                  onClick={() => edit(item)}
                >
                  <span>
                    {item.name && (
                      <span style={{ textTransform: 'uppercase' }}>
                        {item.name},{' '}
                      </span>
                    )}
                    {addressLabel(item)}
                  </span>
                  {item.main && (
                    <span className="circle" aria-label="Основной">
                      <HomeCartMobile />
                    </span>
                  )}
                  <EditPencilMobile />
                </button>
              </ListItem>
            ))}
          </List>
          <Button
            className="buttonAddress"
            variant="contained"
            onClick={add}
            aria-label="Добавить адрес"
          >
            <span style={{ textTransform: 'capitalize' }}>Добавить</span>
            <span>&nbsp;адрес</span>
          </Button>
        </>
      ) : (
        <Grid size={12} className="addr_table">
          <Table aria-label="Мои адреса">
            <TableHead>
              <TableRow>
                <TableCell colSpan={3} className="headTable">
                  Мои адреса
                </TableCell>
                <TableCell colSpan={2} className="headAddTable">
                  <button
                    type="button"
                    className="profile-button headAddTable__"
                    onClick={add}
                    aria-label="Добавить адрес"
                  >
                    <span>Добавить</span>
                  </button>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {addresses.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.city}</TableCell>
                  <TableCell>{streetLabel(item)}</TableCell>
                  <TableCell className={item.main ? 'ChooseAddr' : ''}>
                    {item.main && <div>Основной</div>}
                  </TableCell>
                  <TableCell className="ChangeAddr">
                    <button
                      type="button"
                      className="profile-button"
                      onClick={() => edit(item)}
                      aria-label={'Изменить ' + item.street}
                    >
                      <span>Изменить</span>
                    </button>
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      className="profile-button"
                      onClick={() => remove(item.id)}
                      aria-label={'Удалить ' + item.street}
                    >
                      <CloseIconMin />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Grid>
      )}
      {addresses.length === 0 && <p>Пока нет сохранённых адресов</p>}
    </>
  );
}
