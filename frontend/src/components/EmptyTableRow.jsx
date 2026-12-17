export default function EmptyTableRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan}>
        <div className="table-empty">{children || 'Aucun élément pour le moment.'}</div>
      </td>
    </tr>
  )
}
